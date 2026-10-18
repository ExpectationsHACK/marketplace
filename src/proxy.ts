import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/api/config";
import { REFRESH_COOKIE, clearSessionCookies, needsRefresh, refreshSession, setSessionCookies } from "@/lib/api/tokens";

// Keeps a signed-in browser signed in. Access tokens are short-lived; when
// one is missing or about to run out and a refresh cookie is present, this
// trades it at the API for a new pair before the page or /api call runs, and
// hands the new token to that same request. A refused refresh (signed out
// elsewhere, or a copied token) clears both cookies; an unreachable API
// changes nothing, so a blip never signs anyone out.

export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken || !needsRefresh(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const result = await refreshSession(refreshToken);
  if (result.kind === "unavailable") return NextResponse.next();
  if (result.kind === "refused") {
    request.cookies.delete(SESSION_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request: { headers: request.headers } });
    clearSessionCookies(response);
    return response;
  }

  // This request already carries the new token; the browser gets it for the next one.
  request.cookies.set(SESSION_COOKIE, result.tokens.accessToken);
  const response = NextResponse.next({ request: { headers: request.headers } });
  setSessionCookies(response, result.tokens);
  return response;
}

export const config = {
  // Pages and /api calls; not static files, uploads, or the sign-in route itself (it refreshes for itself).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads/|auth/session).*)"],
};
