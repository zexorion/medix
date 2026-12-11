import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAccess, sha256 } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const rawToken = String(body?.token || body?.code || body?.qr_payload || "").trim();
  if (!rawToken) {
    return NextResponse.json({ error: "يرجى إدخال رمز المشاركة" }, { status: 400 });
  }

  const cleanedCode = rawToken.replace(/^medix:\/\/share\//i, "").trim();
  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();
  const ip = getClientIp(req);

  // 1. Check qr_share_tokens
  const { data: qrEntry } = await admin
    .from("qr_share_tokens")
    .select("*")
    .eq("token", cleanedCode)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .maybeSingle();

  if (qrEntry) {
    await admin
      .from("qr_share_tokens")
      .update({ used_at: nowIso })
      .eq("id", qrEntry.id);

    const shareToken = crypto.randomBytes(24).toString("hex");
    const { data: consent, error: consErr } = await admin
      .from("consents")
      .insert({
        patient_id: qrEntry.patient_id,
        doctor_id: auth.user.id,
        status: "active",
        purpose: "qr_share",
        code_hash: sha256(cleanedCode),
        share_token_hash: sha256(shareToken),
        ttl_minutes: 15,
        approved_at: nowIso,
        redeemed_at: nowIso,
        expires_at: qrEntry.expires_at,
      })
      .select("id, patient_id, expires_at, scope")
      .single();

    if (consErr || !consent) {
      return NextResponse.json({ error: "تعذر تفعيل جلسة المشاركة" }, { status: 500 });
    }

    await logAccess({
      patient_id: consent.patient_id,
      doctor_id: auth.user.id,
      consent_id: consent.id,
      action: "consent_approved",
      ip,
      meta: { via: "qr_token" },
    });

    return NextResponse.json({
      patient_id: consent.patient_id,
      share_token: shareToken,
      expires_at: consent.expires_at,
      scope: consent.scope,
    });
  }

  // 2. Check hashed 6-digit code in consents
  const { data: pendingConsent } = await admin
    .from("consents")
    .select("*")
    .eq("doctor_id", auth.user.id)
    .eq("code_hash", sha256(cleanedCode))
    .eq("status", "pending")
    .gt("expires_at", nowIso)
    .maybeSingle();

  if (pendingConsent) {
    const shareToken = crypto.randomBytes(24).toString("hex");
    await admin
      .from("consents")
      .update({
        status: "active",
        redeemed_at: nowIso,
        share_token_hash: sha256(shareToken),
      })
      .eq("id", pendingConsent.id);

    await logAccess({
      patient_id: pendingConsent.patient_id,
      doctor_id: auth.user.id,
      consent_id: pendingConsent.id,
      action: "consent_approved",
      ip,
      meta: { via: "code_redeem" },
    });

    return NextResponse.json({
      patient_id: pendingConsent.patient_id,
      share_token: shareToken,
      expires_at: pendingConsent.expires_at,
      scope: pendingConsent.scope,
    });
  }

  return NextResponse.json(
    { error: "رمز غير صالح أو منتهي الصلاحية" },
    { status: 403 }
  );
}
