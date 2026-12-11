import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getActiveConsent, getClientIp, logAccess } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "صيغة البيانات غير صالحة" }, { status: 400 });
  }

  const patientId = String(body.patient_id || "").trim();
  if (!patientId) {
    return NextResponse.json({ error: "معرف المريض مطلوب" }, { status: 422 });
  }

  const shareToken = req.headers.get("x-share-token");
  const consent = await getActiveConsent(auth.user.id, patientId, shareToken);
  if (!consent) {
    return NextResponse.json(
      { error: "consent_expired", message: "مطلوب موافقة سارية من المريض لحفظ الزيارة" },
      { status: 403 }
    );
  }

  const approved = Array.isArray(body.approved_medications)
    ? body.approved_medications
    : String(body.approved_medications || "")
        .split(/[,،\n]+/)
        .map((s: string) => s.trim())
        .filter(Boolean);

  const admin = createSupabaseAdminClient();
  const { data: visit, error } = await admin
    .from("medical_visits")
    .insert({
      patient_id: patientId,
      doctor_id: auth.user.id,
      specialty: auth.user.specialty || "",
      visit_date: new Date().toISOString().slice(0, 10),
      chief_complaint: String(body.patient_needs || "").trim(),
      doctor_notes: String(body.doctor_notes || "").trim(),
      patient_needs: String(body.patient_needs || "").trim(),
      approved_medications: approved,
      audio_file_url: String(body.audio_file_url || ""),
      raw_transcript: String(body.raw_transcript || ""),
      diet_instructions: String(body.diet_instructions || ""),
      exercise_instructions: String(body.exercise_instructions || ""),
      lifestyle_warnings: String(body.lifestyle_warnings || ""),
      follow_up_plan: String(body.follow_up_plan || ""),
      ai_patient_summary: String(body.ai_patient_summary || ""),
    })
    .select("*")
    .single();

  if (error || !visit) {
    return NextResponse.json({ error: "فشل حفظ الزيارة الطبية" }, { status: 500 });
  }

  await logAccess({
    patient_id: patientId,
    doctor_id: auth.user.id,
    consent_id: consent.id,
    action: "prescribe",
    ip: getClientIp(req),
    meta: {
      visit_id: visit.id,
      approved_medications: approved,
      override_reason: body.override_reason || null,
    },
  });

  return NextResponse.json(
    {
      visit: {
        ...visit,
        doctor_name: auth.user.full_name,
        doctor_specialty: auth.user.specialty || "",
      },
    },
    { status: 201 }
  );
}
