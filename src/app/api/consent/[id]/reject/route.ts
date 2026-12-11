import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAccess } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const admin = createSupabaseAdminClient();

  const { data: consent } = await admin
    .from("consents")
    .select("id, patient_id, doctor_id, status")
    .eq("id", id)
    .eq("patient_id", auth.user.id)
    .maybeSingle();

  if (!consent) {
    return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
  }

  const { error } = await admin
    .from("consents")
    .update({ status: "rejected" })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: "فشل رفض الطلب" }, { status: 500 });
  }

  await logAccess({
    patient_id: auth.user.id,
    doctor_id: consent.doctor_id,
    consent_id: id,
    action: "consent_rejected",
    ip: getClientIp(req),
  });

  return NextResponse.json({ status: "rejected" });
}
