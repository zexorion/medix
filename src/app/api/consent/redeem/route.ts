import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAccess, sha256 } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const rawInput = String(body?.code || body?.qr_payload || body?.token || "").trim();
  if (!rawInput) {
    return NextResponse.json({ error: "يرجى إدخال كود المشاركة" }, { status: 400 });
  }

  const cleanedCode = rawInput.replace(/^medix:\/\/share\//i, "").trim();
  const codeHash = sha256(cleanedCode);
  const admin = createSupabaseAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const ip = getClientIp(req);

  // Check if doctor has any locked active/pending consent
  const { data: recentConsents } = await admin
    .from("consents")
    .select("*")
    .eq("doctor_id", auth.user.id)
    .in("status", ["pending", "active"])
    .is("revoked_at", null)
    .gt("expires_at", nowIso)
    .order("requested_at", { ascending: false })
    .limit(10);

  const locked = (recentConsents || []).find(
    (c) => c.locked_until && c.locked_until > nowIso
  );
  if (locked) {
    return NextResponse.json(
      { error: "rate_limited", message: "تم تجاوز 5 محاولات خاطئة، انتظر قليلاً قبل المحاولة مرة أخرى" },
      { status: 403 }
    );
  }

  const matched = (recentConsents || []).find(
    (c) => c.code_hash === codeHash && !c.redeemed_at
  );

  if (!matched) {
    // Increment failed_attempts on latest unredeemed consent for this doctor if present
    const latest = (recentConsents || []).find((c) => !c.redeemed_at);
    if (latest) {
      const nextAttempts = Number(latest.failed_attempts || 0) + 1;
      const lockedUntil =
        nextAttempts >= 5 ? new Date(now.getTime() + 5 * 60 * 1000).toISOString() : null;
      await admin
        .from("consents")
        .update({ failed_attempts: nextAttempts, locked_until: lockedUntil })
        .eq("id", latest.id);
    }
    return NextResponse.json(
      { error: "invalid_or_expired_code", message: "كود غير صحيح أو منتهي الصلاحية" },
      { status: 403 }
    );
  }

  const shareToken = crypto.randomBytes(24).toString("hex");
  const { error: updErr } = await admin
    .from("consents")
    .update({
      status: "active",
      redeemed_at: nowIso,
      share_token_hash: sha256(shareToken),
      failed_attempts: 0,
      locked_until: null,
    })
    .eq("id", matched.id);

  if (updErr) {
    return NextResponse.json({ error: "تعذر تفعيل رمز المشاركة" }, { status: 500 });
  }

  const { data: pat } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", matched.patient_id)
    .maybeSingle();

  await logAccess({
    patient_id: matched.patient_id,
    doctor_id: auth.user.id,
    consent_id: matched.id,
    action: "view_record",
    ip,
    meta: { via: "consent_redeem" },
  });

  return NextResponse.json({
    share_token: shareToken,
    patient_id: matched.patient_id,
    patient_name: pat?.full_name || "",
    expires_at: matched.expires_at,
    scope: matched.scope.split(","),
  });
}
