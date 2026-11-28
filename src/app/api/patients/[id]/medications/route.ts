import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

async function saveUpload(file: File, folder: string): Promise<string> {
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(file.name || ".png") || ".png";
  const safeName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(dir, safeName), bytes);
  return `/uploads/${folder}/${safeName}`;
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const ctype = req.headers.get("content-type") || "";

  let name = "";
  let status = "current";
  let drug_class = "";
  let dosage = "";
  let frequency = "";
  let start_date = new Date().toISOString().slice(0, 10);
  let end_date = "";
  let reaction_severity = "";
  let notes = "";
  let prescription_image_url = "";

  if (ctype.includes("multipart/form-data")) {
    const fd = await req.formData();
    name = String(fd.get("name") || "").trim();
    status = String(fd.get("status") || "current");
    drug_class = String(fd.get("drug_class") || "");
    dosage = String(fd.get("dosage") || "");
    frequency = String(fd.get("frequency") || "");
    reaction_severity = String(fd.get("reaction_severity") || "");
    notes = String(fd.get("notes") || "");
    const file = fd.get("prescription_image");
    if (file instanceof File && file.size > 0) {
      prescription_image_url = await saveUpload(file, "prescriptions");
    }
  } else {
    const body = await req.json().catch(() => ({}));
    name = String(body.name || "").trim();
    status = body.status || "current";
    drug_class = String(body.drug_class || "");
    dosage = String(body.dosage || "");
    frequency = String(body.frequency || "");
    start_date = String(body.start_date || start_date);
    end_date = String(body.end_date || "");
    reaction_severity = String(body.reaction_severity || "");
    notes = String(body.notes || "");
    prescription_image_url = String(body.prescription_image_url || "");
  }

  if (!name || !["current", "past", "allergy"].includes(status)) {
    return NextResponse.json({ error: "بيانات الدواء غير مكتملة" }, { status: 400 });
  }

  const store = getStore();
  const med = {
    id: store.nextId++,
    patient_id: id,
    name,
    drug_class,
    dosage,
    frequency,
    status: status as "current" | "past" | "allergy",
    start_date,
    end_date,
    reaction_severity,
    notes,
    prescription_image_url,
  };
  store.medications.unshift(med);
  return NextResponse.json({ medication: med }, { status: 201 });
}
