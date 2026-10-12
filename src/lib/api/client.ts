"use client";

import { useEffect, useState } from "react";
import type { Upload } from "@/lib/types";
import { ApiError } from "./errors";

// Browser → /api/* (same origin) → the Nest API. The proxy route attaches the
// session from its httpOnly cookie, so nothing here ever handles a token.

export async function api<T = void>(
  path: string,
  init: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? "GET",
    headers: init.body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init.signal,
    cache: "no-store",
  });
  if (!res.ok) throw await ApiError.from(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Uploads a photo or PDF; the returned `path` goes into a record's images or document fields. */
export async function uploadFile(file: Blob, filename: string): Promise<Upload> {
  const form = new FormData();
  form.append("file", file, filename);
  const res = await fetch("/api/uploads", { method: "POST", body: form });
  if (!res.ok) throw await ApiError.from(res);
  return (await res.json()) as Upload;
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/** Sends the visitor to sign in, then back here. */
export function goToSignIn() {
  const here = `${window.location.pathname}${window.location.search}`;
  // Called from plain async code (stores, API helpers) that has no router; sign-in is a fresh start anyway.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/signin?next=${encodeURIComponent(here)}`);
}

/**
 * A GET that runs while `path` is non-null. For small client-only reads
 * (e.g. your ads in the sidebar); pages fetch on the server instead.
 */
export function useApiData<T>(path: string | null): { data: T | undefined; error: unknown; loading: boolean } {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: unknown }>({ path: null });

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => setState({ path, data }),
      (error) => {
        if (!controller.signal.aborted) setState({ path, error });
      },
    );
    return () => controller.abort();
  }, [path]);

  const current = state.path === path;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: !!path && !current };
}
