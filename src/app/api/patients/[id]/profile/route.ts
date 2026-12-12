import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { validatePhone } from "@/lib/validation";

const VALID_BLOOD_TYPES = new Set([
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
]);

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "patient");
  if ("error" in auth) return auth.error;

  const { id } = await params;
  if (auth.user.id !== id) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    phone?: string;
    blood_type?: string;
  } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "صيغة البيانات غير صالحة" }, { status: 400 });
  }

  const updates: Record<string, string> = {};

  if (body.phone !== undefined) {
    const phoneResult = validatePhone(String(body.phone));
    if (!phoneResult.isValid || !phoneResult.normalized) {
      return NextResponse.json(
        { error: phoneResult.error || "رقم الموبايل غير صالح" },
        { status: 422 }
      );
    }
    updates.phone = phoneResult.normalized;
  }

  if (body.blood_type !== undefined) {
    const bt = String(body.blood_type).trim().toUpperCase();
    if (!VALID_BLOOD_TYPES.has(bt)) {
      return NextResponse.json(
        { error: "فصيلة الدم غير صالحة (مثال: A+, O-, AB+)" },
        { status: 422 }
      );
    }
    updates.blood_type = bt;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "يجب تحديد رقم الموبايل أو فصيلة الدم للتحديث" },
      { status: 422 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: updated, error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "فشل تحديث بيانات الملف الشخصي" },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile: updated });
}
