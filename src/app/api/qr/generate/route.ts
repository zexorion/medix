import crypto from "crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => ({}));
  const requestedTtl = Number(body?.ttl_minutes);
  const ttlMinutes = [5, 15, 60].includes(requestedTtl) ? requestedTtl : 15;

  const token = "MEDIX-" + crypto.randomBytes(4).toString("hex").toUpperCase();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("qr_share_tokens").insert({
    token,
    patient_id: auth.user.id,
    expires_at: expiresAt,
  });

  if (error) {
    return NextResponse.json({ error: "تعذر إنشاء رمز المشاركة" }, { status: 500 });
  }

  const qr_data_url = await QRCode.toDataURL(token, { width: 220, margin: 1 });
  return NextResponse.json({ token, qr_data_url, expires_at: expiresAt });
}
