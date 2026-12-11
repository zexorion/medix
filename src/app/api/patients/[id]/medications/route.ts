import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getActiveConsent } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { saveUploadedFile } from "@/lib/upload";

export async function POST(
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
    const consent = await getActiveConsent(auth.user.id, id);
    if (!consent) {
      return NextResponse.json({ error: "مطلوب موافقة سارية من المريض" }, { status: 403 });
    }
  }

  const fd = await req.formData().catch(() => null);
  if (!fd) {
    return NextResponse.json({ error: "صيغة البيانات غير صالحة" }, { status: 400 });
  }

  const name = String(fd.get("name") || "").trim();
  if (!name) {
    return NextResponse.json({ error: "اسم الدواء مطلوب" }, { status: 422 });
  }

  const rawStatus = String(fd.get("status") || "current");
  const status = ["current", "past", "allergy"].includes(rawStatus) ? rawStatus : "current";

  const file = fd.get("prescription_image");
  let prescriptionImageUrl = "";
  if (file instanceof File && file.size > 0) {
    prescriptionImageUrl = await saveUploadedFile(file, "prescriptions", id);
  }

  const admin = createSupabaseAdminClient();
  const { data: inserted, error } = await admin
    .from("medications")
    .insert({
      patient_id: id,
      drug_generic: String(fd.get("drug_generic") || name).trim().toLowerCase(),
      name,
      drug_class: String(fd.get("drug_class") || "").trim(),
      dosage: String(fd.get("dosage") || "").trim(),
      frequency: String(fd.get("frequency") || "").trim(),
      status,
      start_date: new Date().toISOString().slice(0, 10),
      reaction_severity: String(fd.get("reaction_severity") || "").trim(),
      notes: String(fd.get("notes") || "").trim(),
      prescription_image_url: prescriptionImageUrl,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "فشل حفظ الدواء" }, { status: 500 });
  }

  return NextResponse.json({ medication: inserted }, { status: 201 });
}
