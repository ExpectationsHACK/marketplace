import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE, clientIp, fromThisSite } from "@/lib/api/config";

// Sign in: trade a phone + one-time code for the API's access token, and keep
// that token in an httpOnly cookie. The browser only ever sees the user.
export async function POST(request: NextRequest) {
  if (!fromThisSite(request.headers)) {
    return NextResponse.json({ statusCode: 403, message: "Cross-site request refused" }, { status: 403 });
  }

  const ip = clientIp(request.headers);
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/auth/otp/verify`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", ...(ip ? { "x-forwarded-for": ip } : {}) },
      body: await request.text(),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ statusCode: 502, message: "Sokoni can't be reached right now. Try again in a moment." }, { status: 502 });
  }

  const body = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return NextResponse.json(body, { status: upstream.status });

  const { accessToken, user, isNewUser } = body as { accessToken: string; user: unknown; isNewUser: boolean };
  const response = NextResponse.json({ user, isNewUser });
  response.cookies.set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: secondsUntilExpiry(accessToken),
  });
  return response;
}

// Sign out.
export async function DELETE() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

/** The cookie lives exactly as long as the token it carries. */
function secondsUntilExpiry(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as { exp?: number };
    if (payload.exp) return Math.max(0, payload.exp - Math.floor(Date.now() / 1000));
  } catch {
    // Unreadable payload: fall through to the API's default lifetime.
  }
  return 7 * 24 * 60 * 60;
}
