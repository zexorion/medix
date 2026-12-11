import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getActiveConsent } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { id } = await params;

  if (auth.user.role === "patient" && auth.user.id !== id) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }
  if (auth.user.role === "doctor") {
    const consent = await getActiveConsent(auth.user.id, id, req.headers.get("x-share-token"));
    if (!consent) {
      return NextResponse.json({ error: "مطلوب موافقة سارية" }, { status: 403 });
    }
  }

  const admin = createSupabaseAdminClient();
  const { data: logs, error } = await admin
    .from("access_logs")
    .select("*")
    .eq("patient_id", id)
    .order("at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: "تعذر تحميل سجل الوصول" }, { status: 500 });
  }

  const docIds = [...new Set((logs || []).map((l) => l.doctor_id).filter(Boolean))];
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

  const entries = (logs || []).map((l) => {
    const doc = l.doctor_id ? docMap.get(l.doctor_id) : undefined;
    return {
      id: l.id,
      doctor_name: doc?.full_name || "النظام",
      specialty: doc?.specialty || "",
      action: l.action,
      at: l.at,
      consent_id: l.consent_id,
      meta: l.meta,
    };
  });

  return NextResponse.json({ entries });
}
