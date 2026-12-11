import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getActiveConsent, getClientIp, logAccess } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const patientId = String(body?.patient_id || "").trim();
  const purpose = String(body?.purpose || "مراجعة التاريخ الطبي وكتابة روشتة").trim();
  const rawTtl = Number(body?.ttl_minutes);
  const ttlMinutes = [5, 15, 60].includes(rawTtl) ? rawTtl : 15;

  if (!patientId) {
    return NextResponse.json({ error: "معرف المريض مطلوب" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: patient } = await admin
    .from("profiles")
    .select("id")
    .eq("id", patientId)
    .eq("role", "patient")
    .maybeSingle();

  if (!patient) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }

  const existingActive = await getActiveConsent(auth.user.id, patientId);
  if (existingActive) {
    return NextResponse.json(
      {
        error: "active_consent_exists",
        message: "توجد موافقة سارية بالفعل",
        consent_id: existingActive.id,
        expires_at: existingActive.expires_at,
      },
      { status: 409 }
    );
  }

  const requestedAt = new Date();
  const expiresAt = new Date(requestedAt.getTime() + ttlMinutes * 60 * 1000);

  const { data: created, error } = await admin
    .from("consents")
    .insert({
      patient_id: patientId,
      doctor_id: auth.user.id,
      status: "pending",
      purpose,
      ttl_minutes: ttlMinutes,
      requested_at: requestedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    })
    .select("id, status, requested_at, expires_at")
    .single();

  if (error || !created) {
    return NextResponse.json({ error: "فشل إرسال طلب الموافقة" }, { status: 500 });
  }

  await logAccess({
    patient_id: patientId,
    doctor_id: auth.user.id,
    consent_id: created.id,
    action: "consent_requested",
    ip: getClientIp(req),
    meta: { purpose, ttl_minutes: ttlMinutes },
  });

  return NextResponse.json(
    {
      consent_id: created.id,
      status: created.status,
      requested_at: created.requested_at,
      expires_at: created.expires_at,
    },
    { status: 201 }
  );
}
