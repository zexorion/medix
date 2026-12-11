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
    .select("id, patient_id, doctor_id")
    .eq("id", id)
    .eq("patient_id", auth.user.id)
    .maybeSingle();

  if (!consent) {
    return NextResponse.json({ error: "المشاركة غير موجودة" }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("consents")
    .update({ status: "revoked", revoked_at: nowIso })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: "فشل إلغاء المشاركة" }, { status: 500 });
  }

  await logAccess({
    patient_id: auth.user.id,
    doctor_id: consent.doctor_id,
    consent_id: id,
    action: "consent_revoked",
    ip: getClientIp(req),
  });

  return NextResponse.json({ status: "revoked", revoked_at: nowIso });
}
