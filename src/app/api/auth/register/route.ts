import { NextResponse } from "next/server";
import { PROFILE_SELECT_COLUMNS } from "@/lib/auth";
import { createSupabaseAdminClient, createSupabaseRouteClient } from "@/lib/supabase/server";
import {
  validateFullName,
  validatePassword,
  validatePhone,
  validateUsername,
} from "@/lib/validation";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة" }, { status: 400 });
  }

  const fullName = String(body.full_name || "").trim();
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  const role = body.role === "doctor" ? "doctor" : "patient";
  const rawPhone = String(body.phone || "").trim();
  const ageNum = Number(body.age);
  const age = Number.isFinite(ageNum) && ageNum > 0 && ageNum < 130 ? Math.round(ageNum) : 30;
  const gender = String(body.gender || "ذكر").trim() || "ذكر";
  const bloodType = String(body.blood_type || "غير معروف").trim() || "غير معروف";
  const specialty = role === "doctor" ? String(body.specialty || "الباطنة والسكري").trim() : "";
  const clinicName = role === "doctor" ? String(body.clinic_name || "عيادة Medix").trim() : "";

  const nameCheck = validateFullName(fullName);
  if (!nameCheck.isValid) {
    return NextResponse.json({ error: nameCheck.error }, { status: 422 });
  }
  const userCheck = validateUsername(username);
  if (!userCheck.isValid) {
    return NextResponse.json({ error: userCheck.error }, { status: 422 });
  }
  const phoneCheck = rawPhone ? validatePhone(rawPhone) : { isValid: true, normalized: "" };
  if (!phoneCheck.isValid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 422 });
  }
  const passCheck = validatePassword(password);
  if (!passCheck.isValid) {
    return NextResponse.json({ error: passCheck.error }, { status: 422 });
  }
  const phone = phoneCheck.normalized || "";

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "اسم المستخدم مسجل بالفعل، اختر اسماً آخر" },
      { status: 409 }
    );
  }

  const email = `${username}@medix.demo`;
  const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role, username },
  });

  if (authErr || !createdAuth.user) {
    return NextResponse.json(
      { error: authErr?.message || "تعذر إنشاء الحساب" },
      { status: 400 }
    );
  }

  let fileNo: string | null = null;
  if (role === "patient") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "patient");
    fileNo = `P${String((count ?? 0) + 1).padStart(3, "0")}`;
  }

  const { data: profile, error: profErr } = await admin
    .from("profiles")
    .insert({
      auth_user_id: createdAuth.user.id,
      username,
      role,
      file_no: fileNo,
      full_name: fullName,
      email,
      phone,
      age,
      gender,
      blood_type: bloodType,
      primary_diagnosis: role === "patient" ? "ملف طبي جديد" : "",
      chronic_conditions: "",
      specialty,
      clinic_name: clinicName,
    })
    .select(PROFILE_SELECT_COLUMNS)
    .single();

  if (profErr || !profile) {
    await admin.auth.admin.deleteUser(createdAuth.user.id).catch(() => {});
    return NextResponse.json(
      { error: "فشل حفظ بيانات الملف الشخصي في قاعدة البيانات" },
      { status: 500 }
    );
  }

  const supabase = await createSupabaseRouteClient();
  await supabase.auth.signInWithPassword({ email, password });

  return NextResponse.json({ user: profile }, { status: 201 });
}
