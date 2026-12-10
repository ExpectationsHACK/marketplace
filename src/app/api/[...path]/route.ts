import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE, clientIp, fromThisSite, localeHeader } from "@/lib/api/config";

// The browser's door to the Sokoni API: /api/* here → /api/* on the Nest
// server. Same origin for the browser (no CORS), and the access token rides in
// an httpOnly cookie that only this server reads.

// Token-issuing routes go through /auth/session, which keeps the token out of page scripts.
// The API's docs (when enabled) stay on the API's own origin, not this site's.
const BLOCKED = new Set(["auth/otp/verify"]);
const BLOCKED_PREFIXES = ["docs", "docs-json"];

/** Plain path segments only: no ".", "..", or slashes smuggled in encoded. */
function acceptable(segments: string[]): boolean {
  return segments.every((s) => s !== "" && s !== "." && s !== ".." && !/[\\/]/.test(s)) && !BLOCKED_PREFIXES.includes(segments[0]);
}

const FORWARD_REQUEST = ["accept", "content-type", "accept-language"];
const FORWARD_RESPONSE = ["content-type", "content-disposition", "cache-control", "retry-after", "x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset", "x-accel-buffering"];

async function forward(request: NextRequest, ctx: RouteContext<"/api/[...path]">) {
  const { path } = await ctx.params;
  const joined = path.map(encodeURIComponent).join("/");
  if (!acceptable(path) || BLOCKED.has(joined)) {
    return NextResponse.json({ statusCode: 404, error: "Not Found", message: "Not found" }, { status: 404 });
  }

  const mutating = request.method !== "GET" && request.method !== "HEAD";
  // Belt and braces with the SameSite=Lax cookie: writes must come from our own pages.
  if (mutating && !fromThisSite(request.headers)) {
    return NextResponse.json({ statusCode: 403, error: "Forbidden", message: "Cross-site request refused" }, { status: 403 });
  }

  const headers = new Headers();
  for (const name of FORWARD_REQUEST) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Signing in is anonymous by definition: a leftover session must not get in its way.
  const token = path[0] === "auth" ? undefined : request.cookies.get(SESSION_COOKIE)?.value;
  const ip = clientIp(request.headers);
  if (ip) headers.set("x-forwarded-for", ip);
  // The language picked here (cookie) wins over the browser's Accept-Language at the API.
  for (const [name, value] of Object.entries(localeHeader(request.cookies))) headers.set(name, value);
  const body = mutating ? await request.arrayBuffer() : undefined;
  const call = (withToken: boolean) => {
    const sent = new Headers(headers);
    if (withToken && token) sent.set("authorization", `Bearer ${token}`);
    return fetch(`${API_URL}/api/${joined}${request.nextUrl.search}`, {
      method: request.method,
      headers: sent,
      body,
      cache: "no-store",
      redirect: "manual",
      // The browser leaving ends the upstream call too (matters for the live event stream).
      signal: request.signal,
    });
  };

  let upstream: Response;
  let refused = false;
  try {
    upstream = await call(true);
    // A token the API no longer honours: retry signed out, so public reads still work.
    if (upstream.status === 401 && token) {
      refused = true;
      upstream = await call(false);
    }
  } catch {
    return NextResponse.json(
      { statusCode: 502, error: "Bad Gateway", message: "Sokoni can't be reached right now. Try again in a moment." },
      { status: 502 },
    );
  }

  const out = new Headers();
  for (const name of FORWARD_RESPONSE) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  const response = new NextResponse(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: out });
  // An expired or revoked token: drop the cookie so the next page renders signed out.
  if (refused) response.cookies.delete(SESSION_COOKIE);
  return response;
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
