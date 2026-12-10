import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import type { Library, MeUser, Storefront } from "@/lib/types";
import { API_URL, SESSION_COOKIE, clientIp, localeHeader } from "./config";
import { ApiError } from "./errors";

// Reads for Server Components. Data is live (listings sell, chats move), so
// nothing is cached across requests; React's cache() dedupes within one render.

/** Per request: did the API refuse this visitor's session token? (The cookie is then dead weight.) */
const staleToken = cache(() => ({ seen: false }));

export async function api<T>(path: string): Promise<T> {
  const [jar, incoming] = await Promise.all([cookies(), headers()]);
  const token = jar.get(SESSION_COOKIE)?.value;
  const ip = clientIp(incoming);
  const call = (withToken: boolean) =>
    fetch(`${API_URL}/api${path}`, {
      headers: {
        accept: "application/json",
        ...(withToken && token ? { authorization: `Bearer ${token}` } : {}),
        ...(ip ? { "x-forwarded-for": ip } : {}),
        ...localeHeader(jar),
      },
      cache: "no-store",
    });

  let res = await call(true);
  // The API refuses any token it can't honour (expired, account gone, secret rotated). Public
  // data must still load, so ask again signed out; personal reads then fail as signed out.
  if (res.status === 401 && token) {
    staleToken().seen = true;
    res = await call(false);
  }
  if (!res.ok) throw await ApiError.from(res);
  return (await res.json()) as T;
}

/** True when this request carried a session cookie the API refused, so the layout can have it cleared. */
export function sessionWasRefused(): boolean {
  return staleToken().seen;
}

/** Like api(), but a 404 is an answer (null) rather than an error. */
export async function apiOrNull<T>(path: string): Promise<T | null> {
  try {
    return await api<T>(path);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export interface Session {
  me: MeUser;
  myShop: Storefront | null;
  library: Library;
}

/** The signed-in person, their shop and their library; null when signed out or the session expired. */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  if (!jar.has(SESSION_COOKIE)) return null;
  try {
    const [me, myShop, library] = await Promise.all([
      api<MeUser>("/me"),
      apiOrNull<Storefront>("/me/storefront"),
      api<Library>("/me/library"),
    ]);
    return { me, myShop, library };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

/**
 * getSession() for places that should still render if the API is down (the
 * shell, public pages): an outage reads as signed out. Next's own control-flow
 * errors (dynamic rendering, redirects) still pass through.
 */
export async function getSessionOrNull(): Promise<Session | null> {
  try {
    return await getSession();
  } catch (error) {
    unstable_rethrow(error);
    console.error("Couldn't load the session", error);
    return null;
  }
}

/** For pages that only make sense signed in: sends visitors to sign in, then back to `next`. */
export async function requireSession(next: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return session;
}

/** Rebuilds "/path?a=1" from a page's path and searchParams, for sign-in round trips. */
export function pathWithQuery(path: string, params: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.set(key, value);
    else if (Array.isArray(value) && value[0] !== undefined) query.set(key, value[0]);
  }
  const s = query.toString();
  return s ? `${path}?${s}` : path;
}
