"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, BellPlus } from "lucide-react";
import type { Category, SavedSearch } from "@/lib/types";
import { useSession } from "@/lib/session";
import { useUnreadCount } from "@/lib/notification-store";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";

/** The bell in the shell, with an unread count. Signed out, there's nothing to show. */
export function NotificationBell({ size = "sm" }: { size?: "sm" | "md" }) {
  const { me } = useSession();
  const unread = useUnreadCount(!!me);
  if (!me) return null;
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className={iconButtonStyles(size, "relative")}
    >
      <Bell className={size === "sm" ? "size-5" : "size-6"} strokeWidth={1.75} aria-hidden />
      {unread > 0 && (
        <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] font-bold text-on-accent">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

/** "Save search": new listings that match become notifications. */
export function SaveSearchButton({ q, category, city, className = "" }: { q?: string; category?: Category; city?: string | null; className?: string }) {
  const { me } = useSession();
  const [saved, setSaved] = useState<SavedSearch | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!me) return goToSignIn();
    setBusy(true);
    try {
      const s = await api<SavedSearch>("/me/saved-searches", {
        method: "POST",
        body: { ...(q ? { q } : {}), ...(category ? { category } : {}), ...(city ? { city } : {}) },
      });
      setSaved(s);
      toast(`Saved. We'll tell you about new ${s.label} listings.`);
    } catch (error) {
      if (isUnauthorized(error)) return goToSignIn();
      toast(errorMessage(error, "We couldn't save this search. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={save} disabled={busy || !!saved} className={buttonStyles("outline", "sm", className)}>
      <BellPlus className="-ml-1 size-4" aria-hidden />
      {saved ? "Search saved" : busy ? "Saving…" : "Save search"}
    </button>
  );
}
