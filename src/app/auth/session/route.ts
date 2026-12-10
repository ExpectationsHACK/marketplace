import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE, clientIp, fromThisSite, localeHeader } from "@/lib/api/config";
import { REFRESH_COOKIE, clearSessionCookies, deviceLabel, endSession, needsRefresh, refreshSession, setSessionCookies } from "@/lib/api/tokens";

// Sign in: trade a phone + one-time code for the API's tokens, and keep them
// in httpOnly cookies. The browser only ever sees the user.
export async function POST(request: NextRequest) {
  if (!fromThisSite(request.headers)) {
    return NextResponse.json({ statusCode: 403, message: "Cross-site request refused" }, { status: 403 });
  }

  const ip = clientIp(request.headers);
  const sent = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/auth/otp/verify`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...(ip ? { "x-forwarded-for": ip } : {}),
        // "That code is not right" in the language picked here.
        ...localeHeader(request.cookies),
      },
      // The device label for "signed-in devices" comes from here, not from the page.
      body: JSON.stringify({ ...sent, device: deviceLabel(request.headers.get("user-agent")) || undefined }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ statusCode: 502, message: "Sokoni can't be reached right now. Try again in a moment." }, { status: 502 });
  }

  const body = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return NextResponse.json(body, { status: upstream.status });

  // Signing in again on this browser replaces its session: end the old one, so it doesn't linger in "signed-in devices".
  const previous = request.cookies.get(REFRESH_COOKIE)?.value;
  if (previous) await endSession(previous);

  const { accessToken, refreshToken, user, isNewUser } = body as { accessToken: string; refreshToken?: string; user: unknown; isNewUser: boolean };
  const response = NextResponse.json({ user, isNewUser });
  setSessionCookies(response, { accessToken, refreshToken });
  return response;
}

// Sign out: end this device's session at the API too, so the refresh token is dead even if it was copied.
// ?everywhere=1 signs out every device on the account (and every access token) at once.
export async function DELETE(request: NextRequest) {
  if (!fromThisSite(request.headers)) {
    return NextResponse.json({ statusCode: 403, message: "Cross-site request refused" }, { status: 403 });
  }
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (request.nextUrl.searchParams.get("everywhere") === "1") {
    // This route isn't covered by proxy.ts, so an access token left idle past its 15 minutes is renewed here first.
    let accessToken = request.cookies.get(SESSION_COOKIE)?.value;
    if (needsRefresh(accessToken) && refreshToken) {
      const refreshed = await refreshSession(refreshToken);
      if (refreshed.kind === "ok") accessToken = refreshed.tokens.accessToken;
    }
    const res = accessToken
      ? await fetch(`${API_URL}/api/auth/logout-all`, { method: "POST", headers: { authorization: `Bearer ${accessToken}` }, cache: "no-store" }).catch(() => null)
      : null;
    // Only report success when the API really did it; otherwise the person must know it didn't happen.
    if (!res || !res.ok) {
      return NextResponse.json({ statusCode: 502, message: "We couldn't sign out your other devices. Try again." }, { status: res?.status === 401 ? 401 : 502 });
    }
  } else if (refreshToken) {
    // If the API is down, the cookies still go, and the session lapses on its own.
    await endSession(refreshToken);
  }
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookies(response);
  return response;
}
