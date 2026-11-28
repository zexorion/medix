import { NextResponse } from "next/server";
import { extractCarePlan } from "@/lib/ai/voice-agent";
import { getPatientRecord } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const record = getPatientRecord(String(body.patient_id || ""));
  const result = extractCarePlan(
    String(body.transcript || ""),
    record?.patient.full_name || ""
  );
  return NextResponse.json(result);
}
