"use client";

import Link from "next/link";
import { Bookmark, CircleCheck, Clock } from "lucide-react";
import { useLibrary, useLibraryActions, useSession } from "@/lib/session";
import { toast } from "@/lib/toast-store";
import { useFormat } from "@/lib/i18n/client";
import type { Formatters } from "@/lib/i18n/format";
import { Avatar, Cover, SavedArt } from "@/components/ui/cover";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { EntityPage, Dot } from "@/components/entity";
import { pagePad } from "@/components/shelf";

const SAVED_COLOR = "#3b2a7a";

function savedAgo(iso: string, f: Formatters) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return f.t("saved.today");
  if (days === 1) return f.t("saved.yesterday");
  if (days < 7) return f.ago(iso);
  return f.date(iso, { month: "short", day: "numeric", year: "numeric" });
}

/** Sokoni's "Liked Songs": every saved listing as one sortable track list. */
export function SavedView() {
  const { me } = useSession();
  const f = useFormat();
  const { t } = f;
  const library = useLibrary();
  const { toggleSaved } = useLibraryActions();
  const rows = library.saved;

  return (
    <EntityPage
      color={SAVED_COLOR}
      art={<SavedArt className="aspect-square w-full" iconClassName="size-[38%]" />}
      title={t("saved.title")}
      meta={
        <>
          {me && (
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Avatar seed={me.id} name={me.name} image={me.avatarUrl} size={24} />
              {me.name}
            </span>
          )}
          <Dot />
          <span>{t(rows.length === 1 ? "browse.listing" : "browse.listings", { count: rows.length })}</span>
        </>
      }
      actions={
        <Link href="/search" className={buttonStyles("outline", "md")}>
          {t("saved.findMore")}
        </Link>
      }
    >
      <div className={`${pagePad} pb-6`}>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <Bookmark className="size-14 text-fg" strokeWidth={1.25} aria-hidden />
            <h2 className="mt-6 text-[2rem] font-bold tracking-[-0.03em]">{t("saved.emptyTitle")}</h2>
            <p className="mt-2 text-subdued">{t("saved.emptyBody")}</p>
            <Link href="/search" className={buttonStyles("primary", "md", "mt-8")}>
              {t("chat.browse")}
            </Link>
          </div>
        ) : (
          <table className="w-full table-fixed text-left">
            <caption className="sr-only">{t("saved.caption")}</caption>
            <thead>
              <tr className="border-b border-line text-sm text-subdued">
                <th scope="col" className="w-10 px-2 pb-2 text-right font-normal">
                  #
                </th>
                <th scope="col" className="px-4 pb-2 font-normal">
                  {t("saved.listing")}
                </th>
                <th scope="col" className="hidden w-[22%] px-4 pb-2 font-normal @3xl/main:table-cell">
                  {t("saved.location")}
                </th>
                <th scope="col" className="hidden w-[16%] px-4 pb-2 font-normal @4xl/main:table-cell">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden />
                    {t("saved.saved")}
                  </span>
                </th>
                <th scope="col" className="w-28 px-4 pb-2 text-right font-normal sm:w-36">
                  {t("saved.price")}
                </th>
                <th scope="col" className="w-14 pb-2">
                  <span className="sr-only">{t("saved.remove")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr aria-hidden>
                <td className="h-4 p-0" />
              </tr>
              {rows.map((entry, i) => {
                const l = entry.listing;
                const { seller } = l;
                const gone = l.status !== "ACTIVE";
                return (
                  <tr key={l.id} className="group text-subdued transition-colors hover:bg-tint">
                    <td className="tabular rounded-l-[4px] px-2 py-2 text-right">{i + 1}</td>
                    <td className="px-4 py-2">
                      <Link href={`/listing/${l.id}`} className="flex min-w-0 items-center gap-3">
                        <Cover seed={l.id} image={l.images[0]} title={l.title} category={l.category} className="size-10 shrink-0" decorative />
                        <span className="min-w-0">
                          <span className={`block truncate ${gone ? "text-subdued line-through" : "text-fg"} group-hover:underline`}>
                            {l.title}
                          </span>
                          <span className="flex items-center gap-1 truncate text-sm">
                            {seller.verified && <VerifiedBadge size={13} label={t("verified.seller")} />}
                            {seller.name}
                            {gone && <span className="text-warning"> · {f.status(l.status).toLowerCase()}</span>}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="hidden truncate px-4 py-2 text-sm @3xl/main:table-cell">{l.location.city}</td>
                    <td className="hidden px-4 py-2 text-sm @4xl/main:table-cell" suppressHydrationWarning>
                      {savedAgo(entry.at, f)}
                    </td>
                    <td className="tabular px-4 py-2 text-right text-sm text-fg">{f.price(l.price, l.currency)}</td>
                    <td className="rounded-r-[4px] py-2 pr-2 text-right">
                      <button
                        type="button"
                        aria-label={t("saved.removeLabel", { title: l.title })}
                        onClick={async () => {
                          if ((await toggleSaved(l)) === false) toast(t("save.undone"));
                        }}
                        className={iconButtonStyles("sm", "text-accent hover:text-accent")}
                      >
                        <CircleCheck className="size-5 fill-accent text-canvas" aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </EntityPage>
  );
}
