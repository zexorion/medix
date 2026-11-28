import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const hospital_name = String(body.hospital_name || "").trim();
  const crisis_reason = String(body.crisis_reason || "").trim();
  const admission_date = String(body.admission_date || "").trim();
  if (!hospital_name || !crisis_reason || !admission_date) {
    return NextResponse.json({ error: "بيانات دخول المستشفى غير مكتملة" }, { status: 400 });
  }
  const store = getStore();
  const hospId = store.nextId++;
  const fluids = (Array.isArray(body.iv_fluids) ? body.iv_fluids : [])
    .filter((f: { fluid_name?: string; quantity_ml?: number }) => f.fluid_name && Number(f.quantity_ml) > 0)
    .map((f: { fluid_name: string; quantity_ml: number; infusion_rate?: string }) => ({
      id: store.nextId++,
      hospitalization_id: hospId,
      fluid_name: String(f.fluid_name),
      quantity_ml: Number(f.quantity_ml),
      infusion_rate: String(f.infusion_rate || ""),
      administered_date: admission_date,
    }));

  const hosp = {
    id: hospId,
    patient_id: id,
    admission_date,
    discharge_date: String(body.discharge_date || ""),
    hospital_name,
    department: String(body.department || ""),
    crisis_reason,
    summary: String(body.summary || ""),
    iv_fluids: fluids,
    total_iv_ml: fluids.reduce((s: number, f: { quantity_ml: number }) => s + f.quantity_ml, 0),
  };
  store.hospitalizations.unshift(hosp);
  return NextResponse.json({ hospitalization: hosp }, { status: 201 });
}
