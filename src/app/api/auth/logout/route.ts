import { NextResponse } from "next/server";
import { createSupabaseRouteClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseRouteClient();
    await supabase.auth.signOut();
  } catch {
    // Even if session is already cleared, return success
  }
  return NextResponse.json({ ok: true });
}
