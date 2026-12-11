import crypto from "crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAccess, sha256 } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const rawTtl = Number(body?.ttl_minutes);
  const ttlMinutes = [5, 15, 60].includes(rawTtl) ? rawTtl : 15;

  const admin = createSupabaseAdminClient();
  const { data: consent } = await admin
    .from("consents")
    .select("*")
    .eq("id", id)
    .eq("patient_id", auth.user.id)
    .maybeSingle();

  if (!consent) {
    return NextResponse.json({ error: "طلب الموافقة غير موجود" }, { status: 404 });
  }
  if (consent.status !== "pending") {
    return NextResponse.json({ error: "تم التعامل مع هذا الطلب مسبقاً" }, { status: 409 });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const qrPayload = `medix://share/${code}`;
  const approvedAt = new Date();
  const expiresAt = new Date(approvedAt.getTime() + ttlMinutes * 60 * 1000);

  const { error } = await admin
    .from("consents")
    .update({
      status: "active",
      ttl_minutes: ttlMinutes,
      code_hash: sha256(code),
      approved_at: approvedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      failed_attempts: 0,
      locked_until: null,
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: "فشل اعتماد الموافقة" }, { status: 500 });
  }

  await logAccess({
    patient_id: auth.user.id,
    doctor_id: consent.doctor_id,
    consent_id: id,
    action: "consent_approved",
    ip: getClientIp(req),
    meta: { ttl_minutes: ttlMinutes },
  });

  const qr_data_url = await QRCode.toDataURL(qrPayload, { width: 220, margin: 1 });

  return NextResponse.json({
    consent_id: id,
    code,
    qr_payload: qrPayload,
    qr_data_url,
    expires_at: expiresAt.toISOString(),
  });
}
