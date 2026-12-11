import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkProposedMedicationsFromDb } from "@/lib/ai/safety-agent";
import { fetchPatientFullRecord, getActiveConsent, getClientIp, logAccess } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة" }, { status: 400 });
  }

  const patientId = String(body.patient_id || "").trim();
  const drugName = String(body.drug_name || body.drug_id || "").trim();
  const dose = String(body.dose || "").trim();
  const frequency = String(body.frequency || "").trim();
  const durationDays = Number(body.duration_days || 7);
  const notes = String(body.notes || "").trim();
  const confirmOverride = Boolean(body.confirm_override);
  const overrideReason = String(body.override_reason || "").trim();

  if (!patientId || !drugName) {
    return NextResponse.json({ error: "المريض واسم الدواء مطلوبان" }, { status: 422 });
  }
  if (Number.isNaN(durationDays) || durationDays <= 0) {
    return NextResponse.json({ error: "راجع البيانات: مدة العلاج غير صالحة" }, { status: 422 });
  }

  const consent = await getActiveConsent(auth.user.id, patientId, req.headers.get("x-share-token"));
  if (!consent) {
    return NextResponse.json(
      { error: "consent_expired", message: "مطلوب موافقة سارية من المريض" },
      { status: 403 }
    );
  }

  const record = await fetchPatientFullRecord(patientId);
  if (!record) {
    return NextResponse.json({ error: "المريض غير موجود" }, { status: 404 });
  }

  const check = await checkProposedMedicationsFromDb(record, [drugName]);
  const alerts = check.results;
  const hasHigh = alerts.some((a) => a.status === "contraindicated" || a.severity === "high");

  if (hasHigh && !confirmOverride) {
    return NextResponse.json(
      {
        saved: false,
        requires_confirmation: true,
        alerts,
      },
      { status: 200 }
    );
  }

  if (hasHigh && confirmOverride && !overrideReason) {
    return NextResponse.json(
      { error: "يرجى كتابة سبب الاستمرار رغم التحذير العالي" },
      { status: 422 }
    );
  }

  const primary = alerts[0];
  const admin = createSupabaseAdminClient();
  const { data: inserted, error } = await admin
    .from("medications")
    .insert({
      patient_id: patientId,
      drug_generic: primary?.generic_name || drugName.toLowerCase(),
      name: primary?.drug_name || drugName,
      drug_class: primary?.drug_class || "",
      dosage: dose,
      frequency,
      route: "oral",
      status: "current",
      start_date: new Date().toISOString().slice(0, 10),
      notes: notes || (overrideReason ? `تجاوز تحذير: ${overrideReason}` : ""),
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return NextResponse.json({ error: "فشل حفظ الروشتة" }, { status: 500 });
  }

  await logAccess({
    patient_id: patientId,
    doctor_id: auth.user.id,
    consent_id: consent.id,
    action: hasHigh ? "override_interaction" : "prescribe",
    ip: getClientIp(req),
    meta: {
      prescription_id: inserted.id,
      drug: primary?.drug_name || drugName,
      override_reason: overrideReason || null,
    },
  });

  return NextResponse.json(
    {
      saved: true,
      prescription_id: inserted.id,
      alerts,
    },
    { status: 201 }
  );
}
