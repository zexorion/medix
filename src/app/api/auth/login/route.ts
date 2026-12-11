import { NextResponse } from "next/server";
import { PROFILE_SELECT_COLUMNS } from "@/lib/auth";
import { createSupabaseAdminClient, createSupabaseRouteClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة" }, { status: 400 });
  }

  const rawIdentifier = String(body.email || body.username || "").trim();
  const password = String(body.password || "");

  if (!rawIdentifier || !password) {
    return NextResponse.json(
      { error: "يرجى إدخال اسم المستخدم وكلمة المرور" },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  let loginEmail = rawIdentifier.toLowerCase();

  if (!loginEmail.includes("@")) {
    const { data: matchedProfile } = await admin
      .from("profiles")
      .select("email")
      .or(`username.eq.${rawIdentifier},phone.eq.${rawIdentifier}`)
      .limit(1)
      .maybeSingle();

    if (!matchedProfile?.email) {
      return NextResponse.json(
        { error: "اسم المستخدم أو رقم الموبايل أو كلمة المرور غير صحيحة" },
        { status: 401 }
      );
    }
    loginEmail = matchedProfile.email;
  }

  const supabase = await createSupabaseRouteClient();
  const { data: authData, error: signInErr } = await supabase.auth.signInWithPassword({
    email: loginEmail,
    password,
  });

  if (signInErr || !authData.user || !authData.session) {
    return NextResponse.json(
      { error: "اسم المستخدم أو كلمة المرور غير صحيحة" },
      { status: 401 }
    );
  }

  const { data: profile, error: profErr } = await admin
    .from("profiles")
    .select(PROFILE_SELECT_COLUMNS)
    .eq("auth_user_id", authData.user.id)
    .single();

  if (profErr || !profile) {
    return NextResponse.json(
      { error: "لم يتم العثور على ملف المستخدم" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    user: profile,
    token: authData.session.access_token,
    user_id: profile.id,
    role: profile.role,
    name: profile.full_name,
    expires_in: authData.session.expires_in,
  });
}
