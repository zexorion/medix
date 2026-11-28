import { NextResponse } from "next/server";
import { generatePreVisitSummary } from "@/lib/ai/summarizer-agent";
import { getPatientRecord } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const record = getPatientRecord(String(body.patient_id || ""));
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }
  return NextResponse.json(generatePreVisitSummary(record));
}
