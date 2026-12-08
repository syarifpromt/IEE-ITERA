import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig, isSupabaseConfigured } from "./config";
import type { UserRole } from "@/types/database";

const AUTH_ROUTES = ["/login", "/register"];

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

function isDosenRoute(pathname: string): boolean {
  return pathname === "/dosen" || pathname.startsWith("/dosen/");
}

function isDosenProdiRoute(pathname: string): boolean {
  return pathname === "/dosen/prodi" || pathname.startsWith("/dosen/prodi/");
}

function isMahasiswaRoute(pathname: string): boolean {
  return pathname === "/mahasiswa" || pathname.startsWith("/mahasiswa/");
}

function copyCookies(source: NextResponse, target: NextResponse): NextResponse {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  return target;
}

export async function updateSession(
  request: NextRequest
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const needsAuthProtection =
    isDosenRoute(pathname) || isMahasiswaRoute(pathname);

  // Graceful guard when .env.local still holds template placeholders
  if (!isSupabaseConfigured()) {
    if (needsAuthProtection) {
      const targetNext = `${pathname}${request.nextUrl.search}`;
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("reason", "supabase_not_configured");
      loginUrl.searchParams.set("next", targetNext);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabasePublicConfig();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always validate user JWT with Supabase Auth server
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (needsAuthProtection) {
      const targetNext = `${pathname}${request.nextUrl.search}`;
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", targetNext);
      return copyCookies(supabaseResponse, NextResponse.redirect(loginUrl));
    }
    return supabaseResponse;
  }

  // Only query profile role when entering protected or auth routes
  if (needsAuthProtection || isAuthRoute(pathname)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_prodi_admin")
      .eq("id", user.id)
      .maybeSingle();

    // Hanya percaya tabel public.profiles sebagai sumber otoritas peran (fail-closed)
    const resolvedRole: UserRole =
      profile?.role === "dosen" ? "dosen" : "mahasiswa";
    const isProdiAdmin =
      resolvedRole === "dosen" && profile?.is_prodi_admin === true;

    const homePath = resolvedRole === "dosen" ? "/dosen" : "/mahasiswa";

    // Redirect authenticated users away from /login or /register
    if (isAuthRoute(pathname)) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = homePath;
      redirectUrl.search = "";
      return copyCookies(supabaseResponse, NextResponse.redirect(redirectUrl));
    }

    // Enforce RBAC isolation between /dosen and /mahasiswa
    if (isDosenRoute(pathname) && resolvedRole !== "dosen") {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/mahasiswa";
      redirectUrl.search = "";
      return copyCookies(supabaseResponse, NextResponse.redirect(redirectUrl));
    }

    if (isDosenProdiRoute(pathname) && !isProdiAdmin) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/dosen";
      redirectUrl.search = "";
      return copyCookies(supabaseResponse, NextResponse.redirect(redirectUrl));
    }

    if (isMahasiswaRoute(pathname) && resolvedRole !== "mahasiswa") {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/dosen";
      redirectUrl.search = "";
      return copyCookies(supabaseResponse, NextResponse.redirect(redirectUrl));
    }
  }

  return supabaseResponse;
}
