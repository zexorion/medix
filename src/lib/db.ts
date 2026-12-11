import crypto from "crypto";
import { PROFILE_SELECT_COLUMNS } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type {
  Hospitalization,
  IvFluid,
  LabTest,
  MedicalVisit,
  Medication,
  PatientFullRecord,
  UserProfile,
} from "@/types/medix";

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "";
}

export async function logAccess(entry: {
  patient_id: string;
  doctor_id?: string | null;
  consent_id?: string | null;
  action:
    | "view_record"
    | "view_summary"
    | "prescribe"
    | "override_interaction"
    | "ai_summary"
    | "consent_requested"
    | "consent_approved"
    | "consent_rejected"
    | "consent_revoked"
    | "denied_access";
  ip?: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("access_logs").insert({
      patient_id: entry.patient_id,
      doctor_id: entry.doctor_id ?? null,
      consent_id: entry.consent_id ?? null,
      action: entry.action,
      ip: entry.ip ?? "",
      meta: entry.meta ?? {},
    });
  } catch {
    // Audit logging must not crash clinical requests if transient
  }
}

export async function getActiveConsent(
  doctorId: string,
  patientId: string,
  shareToken?: string | null
) {
  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();
  let query = admin
    .from("consents")
    .select("*")
    .eq("patient_id", patientId)
    .eq("doctor_id", doctorId)
    .eq("status", "active")
    .is("revoked_at", null)
    .gt("expires_at", nowIso);

  if (shareToken) {
    query = query.eq("share_token_hash", sha256(shareToken));
  }

  const { data } = await query.order("approved_at", { ascending: false }).limit(1).maybeSingle();
  return data;
}

export async function fetchPatientFullRecord(
  patientId: string
): Promise<PatientFullRecord | null> {
  const admin = createSupabaseAdminClient();

  const { data: patient, error: patErr } = await admin
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS)
    .eq("id", patientId)
    .eq("role", "patient")
    .maybeSingle();

  if (patErr || !patient) return null;

  const [medsRes, labsRes, hospsRes, visitsRes] = await Promise.all([
    admin
      .from("medications")
      .select("*")
      .eq("patient_id", patientId)
      .order("id", { ascending: false }),
    admin
      .from("lab_tests")
      .select("*")
      .eq("patient_id", patientId)
      .order("test_date", { ascending: false }),
    admin
      .from("hospitalizations")
      .select("*")
      .eq("patient_id", patientId)
      .order("admission_date", { ascending: false }),
    admin
      .from("medical_visits")
      .select("*")
      .eq("patient_id", patientId)
      .order("visit_date", { ascending: false }),
  ]);

  const medications = (medsRes.data || []) as Medication[];
  const current_medications = medications.filter((m) => m.status === "current");
  const past_medications = medications.filter((m) => m.status === "past");
  const allergies = medications.filter((m) => m.status === "allergy");
  const lab_tests = (labsRes.data || []) as LabTest[];

  const rawHosps = hospsRes.data || [];
  const hospIds = rawHosps.map((h) => h.id);
  const fluidsByHosp = new Map<number, IvFluid[]>();

  if (hospIds.length > 0) {
    const { data: fluids } = await admin
      .from("iv_fluids")
      .select("*")
      .in("hospitalization_id", hospIds)
      .order("id", { ascending: true });
    for (const fl of (fluids || []) as IvFluid[]) {
      const arr = fluidsByHosp.get(fl.hospitalization_id) || [];
      arr.push(fl);
      fluidsByHosp.set(fl.hospitalization_id, arr);
    }
  }

  const hospitalizations: Hospitalization[] = rawHosps.map((h) => {
    const iv_fluids = fluidsByHosp.get(h.id) || [];
    const total_iv_ml = iv_fluids.reduce((sum, f) => sum + Number(f.quantity_ml || 0), 0);
    return {
      ...h,
      iv_fluids,
      total_iv_ml,
    } as Hospitalization;
  });

  const total_iv_fluids_ml = hospitalizations.reduce((sum, h) => sum + h.total_iv_ml, 0);

  const rawVisits = visitsRes.data || [];
  const docIds = [...new Set(rawVisits.map((v) => v.doctor_id).filter(Boolean))];
  const docMap = new Map<string, { full_name: string; specialty: string }>();
  if (docIds.length > 0) {
    const { data: docs } = await admin
      .from("profiles")
      .select("id, full_name, specialty")
      .in("id", docIds);
    for (const d of docs || []) {
      docMap.set(d.id, { full_name: d.full_name, specialty: d.specialty || "" });
    }
  }

  const visits: MedicalVisit[] = rawVisits.map((v) => {
    const doc = docMap.get(v.doctor_id);
    return {
      ...v,
      doctor_name: doc?.full_name || "طبيب معالج",
      doctor_specialty: v.specialty || doc?.specialty || "",
      approved_medications: Array.isArray(v.approved_medications) ? v.approved_medications : [],
    } as MedicalVisit;
  });

  return {
    patient: patient as UserProfile,
    medications,
    current_medications,
    past_medications,
    allergies,
    lab_tests,
    hospitalizations,
    total_iv_fluids_ml,
    visits,
    kpis: {
      current_meds_count: current_medications.length,
      allergies_count: allergies.length,
      labs_count: lab_tests.length,
      hospitalizations_count: hospitalizations.length,
      total_iv_fluids_ml,
      visits_count: visits.length,
    },
  };
}
