import { NextResponse } from "next/server";
import { PROFILE_SELECT_COLUMNS, requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const auth = await requireAuth(req, "doctor");
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const admin = createSupabaseAdminClient();
  const { data: patients, error } = await admin
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS)
    .eq("role", "patient")
    .order("file_no", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "تعذر تحميل قائمة المرضى" }, { status: 500 });
  }

  const filtered = (patients || []).filter((p) => {
    if (!q) return true;
    return (
      (p.full_name || "").toLowerCase().includes(q) ||
      (p.file_no || "").toLowerCase().includes(q) ||
      (p.primary_diagnosis || "").toLowerCase().includes(q)
    );
  });

  const patientIds = filtered.map((p) => p.id);
  const allergyCounts = new Map<string, number>();
  const labCounts = new Map<string, number>();
  const hospCounts = new Map<string, number>();
  const ivTotals = new Map<string, number>();
  const consentStatuses = new Map<string, "none" | "pending" | "active">();

  if (patientIds.length > 0) {
    const nowIso = new Date().toISOString();
    const [medsRes, labsRes, hospsRes, consentsRes] = await Promise.all([
      admin
        .from("medications")
        .select("patient_id")
        .in("patient_id", patientIds)
        .eq("status", "allergy"),
      admin.from("lab_tests").select("patient_id").in("patient_id", patientIds),
      admin
        .from("hospitalizations")
        .select("id, patient_id")
        .in("patient_id", patientIds),
      admin
        .from("consents")
        .select("patient_id, status, expires_at, revoked_at")
        .eq("doctor_id", auth.user.id)
        .in("patient_id", patientIds)
        .in("status", ["pending", "active"]),
    ]);

    for (const r of medsRes.data || []) {
      allergyCounts.set(r.patient_id, (allergyCounts.get(r.patient_id) || 0) + 1);
    }
    for (const r of labsRes.data || []) {
      labCounts.set(r.patient_id, (labCounts.get(r.patient_id) || 0) + 1);
    }

    const hospPatientMap = new Map<number, string>();
    for (const h of hospsRes.data || []) {
      hospCounts.set(h.patient_id, (hospCounts.get(h.patient_id) || 0) + 1);
      hospPatientMap.set(h.id, h.patient_id);
    }

    if (hospPatientMap.size > 0) {
      const { data: fluids } = await admin
        .from("iv_fluids")
        .select("hospitalization_id, quantity_ml")
        .in("hospitalization_id", [...hospPatientMap.keys()]);
      for (const fl of fluids || []) {
        const pid = hospPatientMap.get(fl.hospitalization_id);
        if (pid) {
          ivTotals.set(pid, (ivTotals.get(pid) || 0) + Number(fl.quantity_ml || 0));
        }
      }
    }

    for (const c of consentsRes.data || []) {
      if (
        c.status === "active" &&
        !c.revoked_at &&
        c.expires_at &&
        c.expires_at > nowIso
      ) {
        consentStatuses.set(c.patient_id, "active");
      } else if (c.status === "pending" && consentStatuses.get(c.patient_id) !== "active") {
        consentStatuses.set(c.patient_id, "pending");
      }
    }
  }

  const enriched = filtered.map((p) => ({
    ...p,
    allergies_count: allergyCounts.get(p.id) || 0,
    labs_count: labCounts.get(p.id) || 0,
    hospitalizations_count: hospCounts.get(p.id) || 0,
    total_iv_fluids_ml: ivTotals.get(p.id) || 0,
    consent_status: consentStatuses.get(p.id) || "none",
  }));

  return NextResponse.json({ patients: enriched });
}
