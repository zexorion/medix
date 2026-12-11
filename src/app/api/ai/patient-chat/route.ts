import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { callLlmJson } from "@/lib/ai/llm-client";
import { fetchPatientFullRecord } from "@/lib/db";

const PATIENT_CHAT_SYSTEM = `You are a patient medical record assistant. Answer the patient's question in simple Arabic using ONLY the facts present in the provided JSON record. Never diagnose, never recommend changing or stopping a dose, and never invent numbers or drugs. End with: القرار للطبيب المعالج. Return JSON only: {"answer":"..."}`;

export async function POST(req: Request) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const question = String(body?.question || "").trim();
  if (!question) {
    return NextResponse.json({ error: "السؤال مطلوب" }, { status: 400 });
  }

  const record = await fetchPatientFullRecord(auth.user.id);
  if (!record) {
    return NextResponse.json({ error: "الملف غير موجود" }, { status: 404 });
  }

  const context = {
    name: record.patient.full_name,
    age: record.patient.age,
    primary_diagnosis: record.patient.primary_diagnosis,
    allergies: record.allergies.map((a) => ({ name: a.name, severity: a.reaction_severity })),
    current_medications: record.current_medications.map((m) => ({
      name: m.name,
      dosage: m.dosage,
      frequency: m.frequency,
    })),
    last_labs: record.lab_tests.slice(0, 8).map((l) => ({
      test: l.test_name,
      value: l.value,
      unit: l.unit,
      status: l.status,
      date: l.test_date,
    })),
    last_visits: record.visits.slice(0, 5).map((v) => ({
      date: v.visit_date,
      doctor: v.doctor_name,
      specialty: v.doctor_specialty,
      complaint: v.chief_complaint || v.patient_needs,
      notes: v.doctor_notes,
      follow_up: v.follow_up_plan,
    })),
    hospitalizations: record.hospitalizations.slice(0, 5).map((h) => ({
      admission_date: h.admission_date,
      discharge_date: h.discharge_date,
      hospital: h.hospital_name,
      reason: h.crisis_reason,
      total_iv_ml: h.total_iv_ml,
    })),
  };

  const llm = await callLlmJson<{ answer?: string }>(
    PATIENT_CHAT_SYSTEM,
    { question, record: context },
    { temperature: 0.1, maxTokens: 300 }
  );

  if (llm?.data?.answer) {
    return NextResponse.json({ answer: String(llm.data.answer), model: llm.model });
  }

  // Deterministic fallback from real DB record
  const lower = question.toLowerCase();
  let answer = "";
  if (lower.includes("حساس") || lower.includes("allerg")) {
    answer = record.allergies.length
      ? `الحساسيات المسجلة: ${record.allergies.map((a) => `${a.name} (${a.reaction_severity || "غير محددة"})`).join("، ")}.`
      : "لا توجد حساسيات دوائية مسجلة في ملفك.";
  } else if (lower.includes("تحل") || lower.includes("حرج") || lower.includes("كلى") || lower.includes("lab")) {
    const abnormal = record.lab_tests.filter((l) => l.status !== "normal");
    answer = abnormal.length
      ? `التحاليل غير الطبيعية: ${abnormal.map((l) => `${l.test_name}: ${l.value} ${l.unit} (${l.status}) — ${l.test_date}`).join(" | ")}.`
      : "كل التحاليل المسجلة حالياً ضمن المعدل الطبيعي.";
  } else if (lower.includes("دوا") || lower.includes("علاج") || lower.includes("روشت")) {
    answer = record.current_medications.length
      ? `الأدوية الحالية (${record.current_medications.length}): ${record.current_medications.map((m) => `${m.name} (${m.dosage})`).join("، ")}.`
      : "لا توجد أدوية حالية مسجلة.";
  } else {
    answer = `${record.patient.full_name} (${record.patient.age} سنة) — التشخيص: ${record.patient.primary_diagnosis}. تتناول ${record.current_medications.length} أدوية، ولديك ${record.allergies.length} حساسية.`;
  }

  return NextResponse.json({
    answer: `${answer} القرار للطبيب المعالج.`,
    model: "fallback-template",
  });
}
