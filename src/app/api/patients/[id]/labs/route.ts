import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { saveUploadedFile } from "@/lib/upload";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const { id } = await params;
  if (auth.user.id !== id) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }

  const fd = await req.formData().catch(() => null);
  if (!fd) {
    return NextResponse.json({ error: "صيغة البيانات غير صالحة" }, { status: 400 });
  }

  const testName = String(fd.get("test_name") || "").trim();
  const value = Number(fd.get("value"));
  if (!testName || Number.isNaN(value)) {
    return NextResponse.json({ error: "اسم التحليل والقيمة مطلوبان" }, { status: 422 });
  }

  const rawStatus = String(fd.get("status") || "normal");
  const status = ["normal", "high", "low", "critical"].includes(rawStatus)
    ? rawStatus
    : "normal";

  const file = fd.get("report_file");
  let reportFileUrl = "";
  if (file instanceof File && file.size > 0) {
    reportFileUrl = await saveUploadedFile(file, "labs", id);
  }

  const admin = createSupabaseAdminClient();
  const { data: inserted, error } = await admin
    .from("lab_tests")
    .insert({
      patient_id: id,
      test_name: testName,
      value,
      unit: String(fd.get("unit") || "mg/dL").trim(),
      normal_range: String(fd.get("normal_range") || "").trim(),
      status,
      test_date: String(fd.get("test_date") || new Date().toISOString().slice(0, 10)),
      lab_name: String(fd.get("lab_name") || "").trim(),
      report_file_url: reportFileUrl,
      notes: String(fd.get("notes") || "").trim(),
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "فشل حفظ التحليل" }, { status: 500 });
  }

  return NextResponse.json({ lab_test: inserted }, { status: 201 });
}
