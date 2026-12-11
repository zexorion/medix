import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generateAiSummaryWithCache } from "@/lib/ai/summarizer-agent";
import { fetchPatientFullRecord, getActiveConsent, getClientIp, logAccess } from "@/lib/db";

export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const patientId = String(body?.patient_id || "").trim();
  const force = Boolean(body?.force);
  if (!patientId) {
    return NextResponse.json({ error: "معرف المريض مطلوب" }, { status: 400 });
  }

  let consentId: string | null = null;
  if (auth.user.role === "patient" && auth.user.id !== patientId) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }
  if (auth.user.role === "doctor") {
    const consent = await getActiveConsent(auth.user.id, patientId, req.headers.get("x-share-token"));
    if (!consent) {
      return NextResponse.json({ error: "مطلوب موافقة سارية من المريض" }, { status: 403 });
    }
    consentId = consent.id;
  }

  const record = await fetchPatientFullRecord(patientId);
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }

  const summary = await generateAiSummaryWithCache(record, { force });

  if (auth.user.role === "doctor") {
    await logAccess({
      patient_id: patientId,
      doctor_id: auth.user.id,
      consent_id: consentId,
      action: "ai_summary",
      ip: getClientIp(req),
      meta: { cached: Boolean(summary.cached), model: summary.model || summary.engine },
    });
  }

  return NextResponse.json(summary);
}
