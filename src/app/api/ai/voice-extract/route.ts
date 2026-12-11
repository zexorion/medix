import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { fetchPatientFullRecord } from "@/lib/db";
import { extractCarePlanWithLlm } from "@/lib/ai/voice-agent";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const patientId = String(body?.patient_id || "").trim();
  const transcript = String(body?.transcript || "");

  const record = patientId ? await fetchPatientFullRecord(patientId) : null;
  const patientName = record?.patient.full_name || "";

  const plan = await extractCarePlanWithLlm(transcript, patientName);
  return NextResponse.json(plan);
}
