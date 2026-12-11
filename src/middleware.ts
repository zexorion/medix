import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Refresh session cookies if needed
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isDoctorPortal = pathname.startsWith("/doctor");
  const isPatientPortal = pathname.startsWith("/patient");

  if (!user && (isDoctorPortal || isPatientPortal)) {
    const loginUrl = new URL("/", request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (isDoctorPortal || isPatientPortal)) {
    const role = user.user_metadata?.role as string | undefined;
    if (isDoctorPortal && role === "patient") {
      return NextResponse.redirect(new URL("/patient", request.url));
    }
    if (isPatientPortal && role === "doctor") {
      return NextResponse.redirect(new URL("/doctor", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/doctor/:path*", "/patient/:path*", "/api/:path*"],
};
