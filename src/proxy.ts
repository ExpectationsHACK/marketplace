import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE } from "@/lib/api/config";
import { REFRESH_COOKIE, clearSessionCookies, secondsLeft, setSessionCookies } from "@/lib/api/tokens";

// Keeps a signed-in browser signed in. Access tokens are short-lived; when
// one is missing or about to run out and a refresh cookie is present, this
// trades it at the API for a new pair before the page or /api call runs, and
// hands the new token to that same request. A refused refresh (signed out
// elsewhere, or a copied token) clears both cookies; an unreachable API
// changes nothing, so a blip never signs anyone out.

/** Refresh this long before expiry, so a token never dies mid-request. */
const EARLY_SECONDS = 60;

export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return NextResponse.next();
  const access = request.cookies.get(SESSION_COOKIE)?.value;
  const left = access ? secondsLeft(access) : null;
  if (access && left !== null && left > EARLY_SECONDS) return NextResponse.next();

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.next();
  }

  if (upstream.status === 401 || upstream.status === 400) {
    request.cookies.delete(SESSION_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request: { headers: request.headers } });
    clearSessionCookies(response);
    return response;
  }
  if (!upstream.ok) return NextResponse.next();

  const tokens = (await upstream.json()) as { accessToken: string; refreshToken?: string };
  // This request already carries the new token; the browser gets it for the next one.
  request.cookies.set(SESSION_COOKIE, tokens.accessToken);
  const response = NextResponse.next({ request: { headers: request.headers } });
  setSessionCookies(response, tokens);
  return response;
}

export const config = {
  // Pages and /api calls; not static files, uploads, or the sign-in route itself.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads/|auth/session).*)"],
};
