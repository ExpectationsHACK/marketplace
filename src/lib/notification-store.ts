"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api/client";
import { isLive, onLive } from "./live";

// The unread-notifications badge. Updated by the live connection; while
// that's down, one poller however many badges are on screen (top bar, mobile
// header), only while the tab is visible.

const POLL_MS = 60_000;
let unread = 0;
let watchers = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function set(n: number) {
  unread = n;
  for (const l of listeners) l();
}

export async function refreshUnread() {
  try {
    set((await api<{ unread: number }>("/me/notifications/unread-count")).unread);
  } catch {
    // A missed badge update isn't worth an error; the next poll catches up.
  }
}

/** Unread notifications for the signed-in person; 0 when signed out. */
export function useUnreadCount(enabled: boolean): number {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => unread,
    () => 0,
  );

  useEffect(() => {
    if (!enabled) return;
    if (watchers++ === 0) {
      void refreshUnread();
      timer = setInterval(() => {
        if (document.visibilityState === "visible" && !isLive()) void refreshUnread();
      }, POLL_MS);
    }
    return () => {
      if (--watchers === 0) clearInterval(timer);
    };
  }, [enabled]);

  return enabled ? value : 0;
}

onLive("notification", () => void refreshUnread());
onLive("resync", () => {
  if (watchers > 0) void refreshUnread();
});

export function clearUnread() {
  set(0);
}
