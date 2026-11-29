"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CircleCheck, Ellipsis, Eye, Pencil, Plus, RotateCcw, Tag, Trash2 } from "lucide-react";
import type { Listing } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { Cover } from "@/components/ui/cover";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { MarkSoldDialog } from "@/components/mark-sold-dialog";

const statusDot: Record<Listing["status"], string> = {
  ACTIVE: "bg-accent",
  SOLD: "bg-fg",
  EXPIRED: "bg-warning",
  REMOVED: "bg-faint",
};

type T = ReturnType<typeof useFormat>["t"];

/** Runs a change against the API, confirms it, and re-renders the page from fresh server data. */
function runner(refresh: () => void, t: T) {
  return async (change: () => Promise<unknown>, done: string) => {
    try {
      await change();
      toast(done);
      refresh();
    } catch (error) {
      toast(errorMessage(error, t("hub.failed")));
    }
  };
}

function actionsFor(listing: Listing, run: ReturnType<typeof runner>, markSold: (listing: Listing) => void, t: T): MenuItem[] {
  const path = `/listings/${encodeURIComponent(listing.id)}`;
  const setStatus = (status: Listing["status"]) => () => api(path, { method: "PATCH", body: { status } });
  const renew = () => api(`${path}/renew`, { method: "POST" });
  const items: MenuItem[] = [{ label: t("post.viewListing"), icon: Eye, href: `/listing/${listing.id}` }];
  if (listing.status !== "REMOVED") items.push({ label: t("item.editListing"), icon: Pencil, href: `/dashboard/listings/${listing.id}` });
  if (listing.status === "ACTIVE") {
    items.push({
      label: t("hub.markSold"),
      icon: Tag,
      onSelect: () => markSold(listing),
    });
  } else {
    items.push({
      label: listing.status === "SOLD" ? t("hub.relist") : t("hub.renew30"),
      icon: RotateCcw,
      onSelect: () => run(renew, t("hub.liveAgain")),
    });
  }
  if (listing.status === "ACTIVE") {
    items.push({
      label: t("hub.renew30"),
      icon: CircleCheck,
      onSelect: () => run(renew, t("hub.renewed")),
    });
  }
  if (listing.status !== "REMOVED") {
    items.push({
      label: t("hub.takeDown"),
      icon: Trash2,
      danger: true,
      divider: true,
      onSelect: () => run(setStatus("REMOVED"), t("hub.takenDown")),
    });
  }
  return items;
}

export function ListingsView({ listings }: { listings: Listing[] }) {
  const f = useFormat();
  const t = f.t;
  const router = useRouter();
  const run = runner(() => router.refresh(), t);
  const [selling, setSelling] = useState<Listing | null>(null);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-[-0.02em]">
          {t("hub.yourListings")} <span className="tabular text-subdued">{listings.length}</span>
        </h2>
        <Link href="/post?mode=classified" className={buttonStyles("primary", "sm")}>
          <Plus className="-ml-1 size-4" strokeWidth={3} aria-hidden />
          {t("footer.postListing")}
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg bg-surface px-6 py-14 text-center">
          <p className="text-xl font-bold">{t("hub.noneYet")}</p>
          <p className="mt-1 text-subdued">{t("hub.noneYetBody")}</p>
          <Link href="/post?mode=classified" className={buttonStyles("primary", "sm", "mt-6")}>
            {t("hub.postFirst")}
          </Link>
        </div>
      ) : (
        <table className="w-full table-fixed text-left">
          <caption className="sr-only">{t("hub.yourListings")}</caption>
          <thead>
            <tr className="border-b border-line text-sm text-subdued">
              <th scope="col" className="w-8 pb-2 text-right font-normal">
                #
              </th>
              <th scope="col" className="px-4 pb-2 font-normal">
                {t("hub.colListing")}
              </th>
              <th scope="col" className="hidden w-[16%] px-4 pb-2 font-normal @4xl/main:table-cell">
                {t("hub.colPosted")}
              </th>
              <th scope="col" className="hidden w-[18%] px-4 pb-2 text-right font-normal sm:table-cell">
                {t("item.price")}
              </th>
              <th scope="col" className="w-24 px-2 pb-2 font-normal sm:w-28">
                {t("item.status")}
              </th>
              <th scope="col" className="w-12 pb-2">
                <span className="sr-only">{t("hub.colActions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr aria-hidden>
              <td className="h-3 p-0" />
            </tr>
            {listings.map((listing, i) => {
              const dot = statusDot[listing.status];
              return (
                <tr key={listing.id} className="group text-subdued transition-colors hover:bg-tint">
                  <td className="tabular rounded-l-[4px] py-2 text-right">{i + 1}</td>
                  <td className="px-4 py-2">
                    <Link href={`/listing/${listing.id}`} className="flex min-w-0 items-center gap-3">
                      <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-10 shrink-0" decorative />
                      <span className="min-w-0">
                        <span className="block truncate text-fg group-hover:underline">{listing.title}</span>
                        <span className="block truncate text-sm">
                          {f.category(listing.category)} · {listing.location.city}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-4 py-2 text-sm @4xl/main:table-cell" suppressHydrationWarning>
                    {f.ago(listing.createdAt)}
                  </td>
                  <td className="tabular hidden px-4 py-2 text-right text-sm text-fg sm:table-cell">
                    {f.price(listing.price, listing.currency)}
                  </td>
                  <td className="px-2 py-2">
                    <span className="inline-flex items-center gap-2 text-sm text-fg">
                      <span className={`size-2 rounded-full ${dot}`} aria-hidden />
                      {f.status(listing.status)}
                    </span>
                  </td>
                  <td className="rounded-r-[4px] py-2 pr-1 text-right">
                    <Menu
                      label={t("hub.actionsFor", { title: listing.title })}
                      buttonClassName={iconButtonStyles("sm")}
                      trigger={<Ellipsis className="size-5" aria-hidden />}
                      items={actionsFor(listing, run, setSelling, t)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <MarkSoldDialog listing={selling} onClose={() => setSelling(null)} onDone={() => router.refresh()} />
    </div>
  );
}
