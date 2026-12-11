import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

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

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "صيغة البيانات غير صالحة" }, { status: 400 });
  }

  const hospitalName = String(body.hospital_name || "").trim();
  const crisisReason = String(body.crisis_reason || "").trim();
  if (!hospitalName || !crisisReason) {
    return NextResponse.json(
      { error: "اسم المستشفى وسبب الدخول مطلوبان" },
      { status: 422 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: hosp, error: hospErr } = await admin
    .from("hospitalizations")
    .insert({
      patient_id: id,
      admission_date: String(body.admission_date || new Date().toISOString().slice(0, 10)),
      discharge_date: String(body.discharge_date || ""),
      hospital_name: hospitalName,
      department: String(body.department || "").trim(),
      crisis_reason: crisisReason,
      summary: String(body.summary || "").trim(),
    })
    .select("*")
    .single();

  if (hospErr || !hosp) {
    return NextResponse.json({ error: "فشل حفظ دخول المستشفى" }, { status: 500 });
  }

  const rawFluids = Array.isArray(body.iv_fluids) ? body.iv_fluids : [];
  const validFluids = rawFluids
    .filter((f: { fluid_name?: string }) => String(f?.fluid_name || "").trim() !== "")
    .map((f: { fluid_name: string; quantity_ml?: number; infusion_rate?: string }) => ({
      hospitalization_id: hosp.id,
      fluid_name: String(f.fluid_name).trim(),
      quantity_ml: Number(f.quantity_ml || 0),
      infusion_rate: String(f.infusion_rate || "").trim(),
      administered_date: hosp.admission_date,
    }));

  if (validFluids.length > 0) {
    await admin.from("iv_fluids").insert(validFluids);
  }

  return NextResponse.json({ hospitalization: hosp }, { status: 201 });
}
