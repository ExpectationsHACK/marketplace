import "server-only";
import type { NextResponse } from "next/server";
import { API_URL, SESSION_COOKIE } from "./config";

// The two session cookies, both httpOnly and invisible to page scripts:
// the short-lived access token the API checks on every call, and the refresh
// token that proxy.ts trades for a new pair shortly before the access token
// runs out. Signing out ends the refresh token at the API, not just here.

/** In production the __Host- prefix pins it to this host, Secure, Path=/. */
export const REFRESH_COOKIE = process.env.NODE_ENV === "production" ? "__Host-sokoni_refresh" : "sokoni_refresh";

/** The API's refresh-token lifetime (REFRESH_TOKEN_DAYS); each refresh starts it again. */
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

/** Seconds until a JWT's `exp`, or null when it can't be read. Not a signature check: the API does that. */
export function secondsLeft(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as { exp?: number };
    return payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : null;
  } catch {
    return null;
  }
}

const base = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

export function setSessionCookies(response: NextResponse, tokens: { accessToken: string; refreshToken?: string }) {
  response.cookies.set(SESSION_COOKIE, tokens.accessToken, { ...base, maxAge: Math.max(0, secondsLeft(tokens.accessToken) ?? 15 * 60) });
  // Absent when a parallel refresh already rotated it: the browser keeps the newer one.
  if (tokens.refreshToken) response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE });
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
}

/** Refresh this long before expiry, so a token never dies mid-request. */
export const EARLY_SECONDS = 60;

/** True when the access token is missing, unreadable, or about to run out. */
export function needsRefresh(access: string | undefined): boolean {
  const left = access ? secondsLeft(access) : null;
  return left === null || left <= EARLY_SECONDS;
}

export type RefreshResult =
  | { kind: "ok"; tokens: { accessToken: string; refreshToken?: string } }
  /** The API refused the refresh token: signed out elsewhere, expired, or copied. */
  | { kind: "refused" }
  /** The API couldn't be reached or failed: change nothing, so a blip never signs anyone out. */
  | { kind: "unavailable" };

/** Trades a refresh token for a new pair (POST /auth/refresh). */
export async function refreshSession(refreshToken: string): Promise<RefreshResult> {
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
  } catch {
    return { kind: "unavailable" };
  }
  if (upstream.status === 401 || upstream.status === 400) return { kind: "refused" };
  if (!upstream.ok) return { kind: "unavailable" };
  return { kind: "ok", tokens: (await upstream.json()) as { accessToken: string; refreshToken?: string } };
}

/** Ends a session at the API (POST /auth/logout). Best effort: a failure still lets the cookies go. */
export async function endSession(refreshToken: string): Promise<void> {
  await fetch(`${API_URL}/api/auth/logout`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  }).catch(() => {});
}

/** "Chrome on Android", for the signed-in devices list. Rough on purpose. */
export function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\/|Opera/.test(userAgent)
      ? "Opera"
      : /SamsungBrowser/.test(userAgent)
        ? "Samsung Internet"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
          : /Chrome\//.test(userAgent)
            ? "Chrome"
            : /Safari\//.test(userAgent)
              ? "Safari"
              : "Browser";
  const os = /Android/.test(userAgent)
    ? "Android"
    : /iPhone|iPad|iPod/.test(userAgent)
      ? "iPhone"
      : /Windows/.test(userAgent)
        ? "Windows"
        : /Mac OS X/.test(userAgent)
          ? "Mac"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}
