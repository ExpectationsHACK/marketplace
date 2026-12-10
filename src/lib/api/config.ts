import "server-only";
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n/messages";

// Where the Nest API lives. Only this server talks to it: browsers call the
// same-origin /api proxy (app/api/[...path]/route.ts), so the API needs no
// public URL and no CORS.
export const API_URL = (process.env.SOKONI_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");

/**
 * httpOnly cookie holding the API's access token. Never readable by page
 * scripts. In production the __Host- prefix makes browsers insist on
 * Secure, Path=/ and no Domain, so no subdomain can plant or read it.
 */
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-sokoni_session" : "sokoni_session";

/**
 * The address of whoever sent this request, forwarded to the API so its
 * per-client rate limits see real visitors instead of this one server.
 *
 * The last X-Forwarded-For entry comes from the nearest hop: the load
 * balancer in front of this app (which appends the real client address), or
 * Next itself when nothing is in front (it fills in the socket address, but
 * only if the header is missing). Earlier entries are client-supplied. So in
 * production, run this app behind a proxy that appends X-Forwarded-For;
 * exposed directly, a client could send its own.
 */
export function clientIp(headers: Headers): string | undefined {
  const forwarded = headers.get("x-forwarded-for");
  const last = forwarded?.split(",").at(-1)?.trim();
  return last || headers.get("x-real-ip") || undefined;
}

/**
 * False when a request says it comes from another site. Browsers send Origin
 * on cross-site writes; the literal "null" (sandboxed frames, some privacy
 * modes) or anything unparsable counts as foreign. No Origin at all
 * (non-browser clients) passes: the SameSite=Lax cookie already keeps
 * cross-site writes signed out.
 */
export function fromThisSite(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (origin === null) return true;
  try {
    return new URL(origin).host === headers.get("host");
  } catch {
    return false;
  }
}

/**
 * The language the reader picked here (the sokoni_locale cookie), for the API:
 * its errors, trust factors and reply times come back in it. Without one, the
 * API uses the signed-in account's language, then Accept-Language.
 */
export function localeHeader(cookies: { get(name: string): { value: string } | undefined }): Record<string, string> {
  const saved = cookies.get(LOCALE_COOKIE)?.value;
  return isLocale(saved) ? { "x-sokoni-locale": saved } : {};
}
