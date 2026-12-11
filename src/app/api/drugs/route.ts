import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("drugs")
    .select("id, name, generic_name, drug_class, atc_code, form, strength")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "تعذر تحميل قائمة الأدوية" }, { status: 500 });
  }

  const filtered = (data || []).filter((d) => {
    if (!q) return true;
    return (
      d.name.toLowerCase().includes(q) ||
      d.generic_name.toLowerCase().includes(q) ||
      d.drug_class.toLowerCase().includes(q)
    );
  });

  return NextResponse.json({ drugs: filtered });
}
