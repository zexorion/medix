import { NextResponse } from "next/server";
import { getPatientRecord } from "@/lib/store";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const record = getPatientRecord(id);
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }
  return NextResponse.json(record);
}
