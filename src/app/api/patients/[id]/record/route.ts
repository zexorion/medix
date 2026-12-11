import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  fetchPatientFullRecord,
  getActiveConsent,
  getClientIp,
  logAccess,
} from "@/lib/db";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const ip = getClientIp(req);

  if (auth.user.role === "patient") {
    if (auth.user.id !== id) {
      return NextResponse.json({ error: "غير مصرح بعرض ملف مريض آخر" }, { status: 403 });
    }
    const record = await fetchPatientFullRecord(id);
    if (!record) {
      return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
    }
    return NextResponse.json(record);
  }

  // Doctor access requires active, unrevoked, unexpired consent
  const shareToken = req.headers.get("x-share-token");
  const consent = await getActiveConsent(auth.user.id, id, shareToken);

  if (!consent) {
    await logAccess({
      patient_id: id,
      doctor_id: auth.user.id,
      action: "denied_access",
      ip,
      meta: { reason: shareToken ? "invalid_or_expired_token" : "no_active_consent" },
    });
    return NextResponse.json(
      { error: "consent_expired", message: "محتاج موافقة المريض أو انتهت مدة المشاركة" },
      { status: 403 }
    );
  }

  const record = await fetchPatientFullRecord(id);
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }

  await logAccess({
    patient_id: id,
    doctor_id: auth.user.id,
    consent_id: consent.id,
    action: "view_record",
    ip,
  });

  return NextResponse.json({
    ...record,
    consent: {
      id: consent.id,
      expires_at: consent.expires_at,
      scope: consent.scope,
    },
  });
}
