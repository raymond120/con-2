import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/accept-invite",
  "/setup-2fa",
  "/_next",
  "/favicon",
  "/brand",
  "/api",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = NextResponse.next();

  // Default to English on first visit. The user can switch via the locale toggle,
  // and the operator's stored language preference is applied at sign-in.
  // We deliberately do NOT auto-detect from Accept-Language so the dashboard
  // does not flip into RTL without explicit consent.
  const existing = request.cookies.get("cg_lang");
  if (!existing) {
    response.cookies.set("cg_lang", "en", {
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
      sameSite: "lax",
    });
  }

  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  if (isPublic) return response;

  if (pathname.startsWith("/dashboard")) {
    const accessToken = request.cookies.get("cg_access");
    if (!accessToken) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$).*)"],
};
