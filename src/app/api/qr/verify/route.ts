import { NextResponse } from "next/server";
import { verifyQrToken } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = String(body.token || "").trim();
  const patientId = verifyQrToken(token);
  if (!patientId) {
    return NextResponse.json({ error: "رمز QR غير صالح أو منتهي الصلاحية (15 دقيقة)" }, { status: 404 });
  }
  return NextResponse.json({ patient_id: patientId });
}
