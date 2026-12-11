import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  const { data: rows, error } = await admin
    .from("consents")
    .select("id, doctor_id, status, purpose, ttl_minutes, requested_at, approved_at, expires_at")
    .eq("patient_id", auth.user.id)
    .in("status", ["pending", "active"])
    .is("revoked_at", null)
    .gt("expires_at", nowIso)
    .order("requested_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "تعذر تحميل طلبات الموافقة" }, { status: 500 });
  }

  const docIds = [...new Set((rows || []).map((r) => r.doctor_id))];
  const docMap = new Map<string, { full_name: string; specialty: string; clinic_name: string }>();
  if (docIds.length > 0) {
    const { data: docs } = await admin
      .from("profiles")
      .select("id, full_name, specialty, clinic_name")
      .in("id", docIds);
    for (const d of docs || []) {
      docMap.set(d.id, {
        full_name: d.full_name,
        specialty: d.specialty || "",
        clinic_name: d.clinic_name || "",
      });
    }
  }

  const requests = (rows || [])
    .filter((r) => r.status === "pending")
    .map((r) => {
      const doc = docMap.get(r.doctor_id);
      return {
        consent_id: r.id,
        doctor_name: doc?.full_name || "طبيب",
        specialty: doc?.specialty || "",
        clinic: doc?.clinic_name || "",
        purpose: r.purpose,
        ttl_minutes: r.ttl_minutes,
        requested_at: r.requested_at,
      };
    });

  const active_consents = (rows || [])
    .filter((r) => r.status === "active")
    .map((r) => {
      const doc = docMap.get(r.doctor_id);
      return {
        consent_id: r.id,
        doctor_name: doc?.full_name || "طبيب",
        specialty: doc?.specialty || "",
        clinic: doc?.clinic_name || "",
        approved_at: r.approved_at,
        expires_at: r.expires_at,
      };
    });

  return NextResponse.json({ requests, active_consents });
}
