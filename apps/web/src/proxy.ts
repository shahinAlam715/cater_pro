import { NextResponse, type NextRequest } from "next/server";

/**
 * Route guard (Next.js 16 "proxy", formerly middleware).
 *
 * This is an OPTIMISTIC check only: it verifies the presence of the Better Auth
 * session cookie to avoid flashing the login page to signed-in users. Real
 * authentication/authorization happens on the API for every protected request.
 */

const SESSION_COOKIES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "__Host-better-auth.session_token",
] as const;

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIES.some((name) => Boolean(request.cookies.get(name)?.value));
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const signedIn = hasSessionCookie(request);

  // Protected area: require a session cookie.
  if (pathname.startsWith("/dashboard")) {
    if (!signedIn) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // Auth pages are reachable for everyone (navbar Login/Register must land
  // there even with a session cookie); the forms/pages handle signed-in state.

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
