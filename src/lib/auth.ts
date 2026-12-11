import { NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseRouteClient } from "@/lib/supabase/server";
import type { UserProfile, UserRole } from "@/types/medix";

export const PROFILE_SELECT_COLUMNS =
  "id, username, role, full_name, file_no, email, phone, age, gender, blood_type, primary_diagnosis, chronic_conditions, specialty, clinic_name, license_no, allergies_summary";

/**
 * Resolves the currently authenticated user from Supabase Auth session cookies
 * (or an Authorization: Bearer <jwt> header) and returns their public.profiles row.
 */
export async function getAuthenticatedProfile(req?: Request): Promise<UserProfile | null> {
  try {
    const admin = createSupabaseAdminClient();

    // Support Bearer token header for API/Postman/eval callers as well as browser cookies
    const authHeader = req?.headers.get("authorization") || req?.headers.get("Authorization");
    if (authHeader?.toLowerCase().startsWith("bearer ")) {
      const jwt = authHeader.slice(7).trim();
      if (jwt) {
        const { data: userData, error: jwtErr } = await admin.auth.getUser(jwt);
        if (!jwtErr && userData.user) {
          const { data: profile } = await admin
            .from("profiles")
            .select(PROFILE_SELECT_COLUMNS)
            .eq("auth_user_id", userData.user.id)
            .single();
          if (profile) return profile as UserProfile;
        }
      }
    }

    const supabase = await createSupabaseRouteClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;

    const { data: profile } = await admin
      .from("profiles")
      .select(PROFILE_SELECT_COLUMNS)
      .eq("auth_user_id", user.id)
      .single();

    return (profile as UserProfile) || null;
  } catch {
    return null;
  }
}

export async function requireAuth(
  req?: Request,
  requiredRole?: UserRole
): Promise<{ user: UserProfile } | { error: NextResponse }> {
  const user = await getAuthenticatedProfile(req);
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "غير مصرح: يرجى تسجيل الدخول أولاً" },
        { status: 401 }
      ),
    };
  }
  if (requiredRole && user.role !== requiredRole) {
    return {
      error: NextResponse.json(
        { error: "صلاحية غير كافية لهذا الإجراء" },
        { status: 403 }
      ),
    };
  }
  return { user };
}
