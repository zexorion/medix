import { NextResponse } from "next/server";
import { authenticateDemoUser } from "@/lib/store";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const user = authenticateDemoUser(String(body.username || "").trim(), String(body.password || ""));
  if (!user) {
    return NextResponse.json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" }, { status: 401 });
  }
  return NextResponse.json({ user });
}
