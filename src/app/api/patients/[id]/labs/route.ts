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

  let test_name = "";
  let value: number | null = null;
  let unit = "";
  let normal_range = "";
  let status = "normal";
  let test_date = new Date().toISOString().slice(0, 10);
  let lab_name = "";
  let notes = "";
  let report_file_url = "";

  if (ctype.includes("multipart/form-data")) {
    const fd = await req.formData();
    test_name = String(fd.get("test_name") || "").trim();
    const rawVal = fd.get("value");
    value = rawVal !== null && rawVal !== "" ? Number(rawVal) : null;
    unit = String(fd.get("unit") || "");
    normal_range = String(fd.get("normal_range") || "");
    status = String(fd.get("status") || "normal");
    test_date = String(fd.get("test_date") || test_date);
    lab_name = String(fd.get("lab_name") || "");
    notes = String(fd.get("notes") || "");
    const file = fd.get("report_file");
    if (file instanceof File && file.size > 0) {
      report_file_url = await saveUpload(file, "labs");
    }
  } else {
    const body = await req.json().catch(() => ({}));
    test_name = String(body.test_name || "").trim();
    value = body.value !== undefined && body.value !== "" ? Number(body.value) : null;
    unit = String(body.unit || "");
    normal_range = String(body.normal_range || "");
    status = body.status || "normal";
    test_date = String(body.test_date || test_date);
    lab_name = String(body.lab_name || "");
    notes = String(body.notes || "");
    report_file_url = String(body.report_file_url || "");
  }

  if (!test_name || value === null || Number.isNaN(value)) {
    return NextResponse.json({ error: "بيانات التحليل غير مكتملة" }, { status: 400 });
  }

  const store = getStore();
  const lab = {
    id: store.nextId++,
    patient_id: id,
    test_name,
    value,
    unit,
    normal_range,
    status: status as "normal" | "high" | "low" | "critical",
    test_date,
    lab_name,
    report_file_url,
    notes,
  };
  store.lab_tests.unshift(lab);
  return NextResponse.json({ lab_test: lab }, { status: 201 });
}
