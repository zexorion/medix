import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { fetchPatientFullRecord, getActiveConsent } from "@/lib/db";
import { checkProposedMedicationsFromDb } from "@/lib/ai/safety-agent";

export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const patientId = String(body?.patient_id || "").trim();
  if (!patientId) {
    return NextResponse.json({ error: "معرف المريض مطلوب" }, { status: 400 });
  }

  if (auth.user.role === "patient" && auth.user.id !== patientId) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }
  if (auth.user.role === "doctor") {
    const consent = await getActiveConsent(auth.user.id, patientId, req.headers.get("x-share-token"));
    if (!consent) {
      return NextResponse.json({ error: "مطلوب موافقة سارية من المريض" }, { status: 403 });
    }
  }

  const record = await fetchPatientFullRecord(patientId);
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }

  const raw = body?.proposed_meds;
  const medsList = Array.isArray(raw)
    ? raw.map((x) => String(x))
    : String(raw || "")
        .split(/[,،\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

  const result = await checkProposedMedicationsFromDb(record, medsList);
  return NextResponse.json(result);
}
