import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getAuthenticatedProfile(req);
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  return NextResponse.json({ user });
}
