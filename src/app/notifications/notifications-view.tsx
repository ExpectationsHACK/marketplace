"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { BellOff, Search, TrendingDown, TriangleAlert, X } from "lucide-react";
import type { NotificationItem, SavedSearch } from "@/lib/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { categoryMeta } from "@/lib/categories";
import { timeAgo } from "@/lib/format";
import { clearUnread } from "@/lib/notification-store";
import { toast } from "@/lib/toast-store";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";

function searchHref(s: SavedSearch) {
  if (s.category && !s.q) return `/listings/${s.category}${s.city ? `?city=${encodeURIComponent(s.city)}` : ""}`;
  return `/search?q=${encodeURIComponent([s.q, s.city, s.category ? categoryMeta[s.category].label : ""].filter(Boolean).join(" "))}`;
}

export function NotificationsView({ items, searches }: { items: NotificationItem[]; searches: SavedSearch[] }) {
  const router = useRouter();

  // Seeing them is reading them.
  useEffect(() => {
    if (!items.some((n) => !n.read)) return;
    api("/me/notifications/read", { method: "POST", body: {} })
      .then(clearUnread)
      .catch(() => {});
  }, [items]);

  async function remove(s: SavedSearch) {
    try {
      await api(`/me/saved-searches/${encodeURIComponent(s.id)}`, { method: "DELETE" });
      toast(`Stopped alerts for ${s.label}`);
      router.refresh();
    } catch (error) {
      toast(errorMessage(error, "That didn't work. Try again."));
    }
  }

  return (
    <div className="grid grid-cols-1 gap-10 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-label="Notifications">
        {items.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg bg-surface px-6 py-14 text-center">
            <BellOff className="size-12 text-subdued" strokeWidth={1.25} aria-hidden />
            <p className="mt-4 text-xl font-bold">Nothing yet</p>
            <p className="mt-1 max-w-sm text-subdued">Save a search, or save a listing, and we&apos;ll tell you about new matches and price drops here.</p>
            <Link href="/search" className={buttonStyles("primary", "sm", "mt-6")}>
              Search listings
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg bg-surface">
            {items.map((n) => {
              const Icon = n.kind === "PRICE_DROP" ? TrendingDown : n.kind === "SYSTEM" ? TriangleAlert : Search;
              return (
                <li key={n.id}>
                  <Link href={n.href} className="flex gap-4 p-4 transition-colors hover:bg-tint">
                    <Icon className={`mt-0.5 size-5 shrink-0 ${n.kind === "PRICE_DROP" ? "text-accent" : "text-subdued"}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`truncate ${n.read ? "font-semibold" : "font-bold"}`}>{n.title}</span>
                        {!n.read && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="New" />}
                      </span>
                      <span className="tabular mt-0.5 block truncate text-sm text-subdued">{n.body}</span>
                    </span>
                    <span className="shrink-0 text-xs text-subdued" suppressHydrationWarning>
                      {timeAgo(n.createdAt)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside aria-labelledby="saved-searches" className="h-fit rounded-lg bg-surface p-5">
        <h2 id="saved-searches" className="font-bold">
          Saved searches
        </h2>
        {searches.length === 0 ? (
          <p className="mt-2 text-sm text-subdued">Search for something, then tap &ldquo;Save search&rdquo; to hear about new listings.</p>
        ) : (
          <ul className="mt-3 space-y-1">
            {searches.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <Link href={searchHref(s)} className="min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-tint">
                  {s.label}
                </Link>
                <button type="button" onClick={() => remove(s)} aria-label={`Stop alerts for ${s.label}`} className={iconButtonStyles("sm")}>
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
