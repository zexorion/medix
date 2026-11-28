import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const store = getStore();
  const approved = Array.isArray(body.approved_medications)
    ? body.approved_medications
    : String(body.approved_medications || "")
        .split(/[,،\n]+/)
        .map((s: string) => s.trim())
        .filter(Boolean);

  const visit = {
    id: store.nextId++,
    patient_id: String(body.patient_id || ""),
    doctor_id: String(body.doctor_id || "doc-1"),
    doctor_name: String(body.doctor_name || "د. أحمد المنصور"),
    doctor_specialty: "استشاري أمراض القلب والقسطرة",
    visit_date: new Date().toISOString().slice(0, 10),
    doctor_notes: String(body.doctor_notes || ""),
    patient_needs: String(body.patient_needs || ""),
    approved_medications: approved,
    audio_file_url: String(body.audio_file_url || ""),
    raw_transcript: String(body.raw_transcript || ""),
    diet_instructions: String(body.diet_instructions || ""),
    exercise_instructions: String(body.exercise_instructions || ""),
    lifestyle_warnings: String(body.lifestyle_warnings || ""),
    follow_up_plan: String(body.follow_up_plan || ""),
    ai_patient_summary: String(body.ai_patient_summary || ""),
  };
  store.visits.unshift(visit);
  return NextResponse.json({ visit }, { status: 201 });
}
