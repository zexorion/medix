import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const admin = createSupabaseAdminClient();
    const { count, error } = await admin
      .from("drugs")
      .select("id", { count: "exact", head: true });
    if (error) {
      return NextResponse.json({ ok: false, db: error.message }, { status: 503 });
    }
    return NextResponse.json({ ok: true, db: "connected", drugs_count: count ?? 0 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, db: err instanceof Error ? err.message : "unconfigured" },
      { status: 503 }
    );
  }
}
