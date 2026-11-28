import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { generateQrToken } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const patientId = String(body.patient_id || "").trim();
  if (!patientId) {
    return NextResponse.json({ error: "patient_id مطلوب" }, { status: 400 });
  }
  const { token, expires_at } = generateQrToken(patientId);
  const qr_data_url = await QRCode.toDataURL(token, { width: 260, margin: 2 });
  return NextResponse.json({ token, expires_at, qr_data_url });
}
