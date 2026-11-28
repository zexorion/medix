import { NextResponse } from "next/server";
import { listPatientsForDoctor } from "@/lib/store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  return NextResponse.json({ patients: listPatientsForDoctor(q) });
}
