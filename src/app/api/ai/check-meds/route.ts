import { NextResponse } from "next/server";
import { checkProposedMedications } from "@/lib/ai/safety-agent";
import { getPatientRecord } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const record = getPatientRecord(String(body.patient_id || ""));
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }
  let meds: string[] = [];
  if (Array.isArray(body.proposed_meds)) {
    meds = body.proposed_meds;
  } else if (typeof body.proposed_meds === "string") {
    meds = body.proposed_meds.split(/[,،\n]+/).map((s: string) => s.trim()).filter(Boolean);
  }
  return NextResponse.json(checkProposedMedications(record, meds));
}
