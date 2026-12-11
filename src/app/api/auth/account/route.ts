import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient, createSupabaseRouteClient } from "@/lib/supabase/server";

export async function DELETE(req: Request) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const password = String(body?.password || "");
  if (!password) {
    return NextResponse.json(
      { error: "يرجى إدخال كلمة المرور لتأكيد حذف الحساب" },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: prof } = await admin
    .from("profiles")
    .select("auth_user_id, email")
    .eq("id", auth.user.id)
    .single();

  if (!prof?.auth_user_id || !prof?.email) {
    return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
  }

  // Re-authenticate password before irreversible deletion
  const verifier = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { error: pwErr } = await verifier.auth.signInWithPassword({
    email: prof.email,
    password,
  });

  if (pwErr) {
    return NextResponse.json(
      { error: "كلمة المرور غير صحيحة" },
      { status: 403 }
    );
  }

  const { error: rpcErr } = await admin.rpc("delete_user_account", {
    target_auth_user_id: prof.auth_user_id,
  });
  if (rpcErr) {
    return NextResponse.json(
      { error: "تعذر حذف بيانات الحساب من قاعدة البيانات" },
      { status: 500 }
    );
  }

  const { error: delAuthErr } = await admin.auth.admin.deleteUser(prof.auth_user_id);
  if (delAuthErr) {
    return NextResponse.json(
      { error: "تم حذف البيانات لكن تعذر حذف حساب المصادقة" },
      { status: 500 }
    );
  }

  try {
    const supabase = await createSupabaseRouteClient();
    await supabase.auth.signOut();
  } catch {
    // Session cleared
  }

  return NextResponse.json({ ok: true });
}
