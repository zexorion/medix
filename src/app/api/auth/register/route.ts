import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  const full_name = String(body.full_name || "").trim();

  if (!username || !password || !full_name) {
    return NextResponse.json(
      { error: "يرجى إدخال الاسم الكامل واسم المستخدم وكلمة المرور" },
      { status: 400 }
    );
  }

  const store = getStore();
  if (store.users.some((u) => u.username === username)) {
    return NextResponse.json({ error: "اسم المستخدم مسجل بالفعل" }, { status: 409 });
  }

  const newUser = {
    id: `pat-${store.nextId++}`,
    username,
    password,
    role: "patient" as const,
    full_name,
    age: Number(body.age || 45),
    gender: String(body.gender || "ذكر"),
    blood_type: String(body.blood_type || "O+"),
    primary_diagnosis: String(body.primary_diagnosis || "متابعة طبية عامة"),
    chronic_conditions: "",
    specialty: "",
  };

  store.users.push(newUser);
  const { password: _pw, ...profile } = newUser;
  return NextResponse.json({ user: profile }, { status: 201 });
}
