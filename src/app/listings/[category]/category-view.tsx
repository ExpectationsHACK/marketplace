"use client";

import Link from "next/link";
import { ArrowDownWideNarrow, Check } from "lucide-react";
import type { Category, Listing, Page } from "@/lib/types";
import { categories, categoryMeta } from "@/lib/categories";
import { buttonStyles, chipStyles } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { ListingCard } from "@/components/listing-card";
import { pagePad } from "@/components/shelf";
import { SaveSearchButton } from "@/components/alerts";
import { NearMeChip } from "@/components/near-me";
import { SORTS, type Sort } from "./sorts";
import { useFormat } from "@/lib/i18n/client";

interface Filters {
  city: string | null;
  verifiedOnly: boolean;
  sort: Sort;
  /** "Near me": the searcher's rounded position, kept in the URL. */
  near: { lat: number; lng: number } | null;
}

export function CategoryView({
  category,
  liveCount,
  cities,
  filters,
  results,
}: {
  category: Category;
  liveCount: number;
  cities: string[];
  filters: Filters;
  results: Page<Listing>;
}) {
  const meta = categoryMeta[category];
  const f = useFormat();
  const { t } = f;
  const label = f.category(category);
  const sortLabel = t(SORTS.find((s) => s.id === filters.sort)?.label ?? "sort.newest");
  const filtered = filters.city !== null || filters.verifiedOnly || filters.near !== null;
  const pages = Math.max(1, Math.ceil(results.total / results.limit));

  // Every filter is a link: the server does the filtering, and back/forward just work.
  const href = (patch: Partial<Filters> & { page?: number }) => {
    const next = { ...filters, ...patch };
    const params = new URLSearchParams();
    if (next.city) params.set("city", next.city);
    if (next.verifiedOnly) params.set("verified", "1");
    if (next.near) {
      params.set("lat", String(next.near.lat));
      params.set("lng", String(next.near.lng));
    }
    if (next.sort !== "newest" && (next.sort !== "distance" || next.near)) params.set("sort", next.sort);
    if (patch.page && patch.page > 1) params.set("page", String(patch.page));
    const s = params.toString();
    return s ? `/listings/${category}?${s}` : `/listings/${category}`;
  };
  // A city and "Near me" are two answers to "where": picking one drops the other.
  const withoutNear = { near: null, sort: filters.sort === "distance" ? ("newest" as const) : filters.sort };
  const allCities = filters.city === null && filters.near === null;

  return (
    <div className="relative isolate">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[22rem]" style={{ backgroundColor: meta.color }}>
        <div className="h-full bg-gradient-to-b from-black/10 via-black/45 to-canvas" />
      </div>

      <header className={`${pagePad} pb-8 pt-16 lg:pt-24`}>
        <h1 className="text-[clamp(3rem,8vw,6rem)] font-black leading-none tracking-[-0.04em] text-fg">{label}</h1>
        <p className="mt-4 text-fg/90">
          {f.blurb(category)} · {t(liveCount === 1 ? "browse.live" : "browse.liveMany", { count: f.number(liveCount) })}
        </p>
      </header>

      <div className={pagePad}>
        <nav aria-label={t("browse.otherCategories")} className="mb-5 flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {categories.map((cat) => (
            <Link
              key={cat}
              href={`/listings/${cat}`}
              aria-current={cat === category ? "page" : undefined}
              className={chipStyles(cat === category)}
            >
              {f.category(cat)}
            </Link>
          ))}
        </nav>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label={t("browse.filter")} className="flex flex-wrap gap-2">
            <Link
              href={href({ city: null, ...withoutNear })}
              replace
              scroll={false}
              aria-current={allCities ? "true" : undefined}
              className={chipStyles(allCities)}
            >
              {t("browse.allCities")}
            </Link>
            {cities.map((c) => (
              <Link
                key={c}
                href={href({ city: filters.city === c ? null : c, ...withoutNear })}
                replace
                scroll={false}
                aria-current={filters.city === c ? "true" : undefined}
                className={chipStyles(filters.city === c)}
              >
                {c}
              </Link>
            ))}
            <Link
              href={href({ verifiedOnly: !filters.verifiedOnly })}
              replace
              scroll={false}
              aria-current={filters.verifiedOnly ? "true" : undefined}
              className={chipStyles(filters.verifiedOnly)}
            >
              <VerifiedBadge size={14} label={null} />
              {t("browse.verifiedSellers")}
            </Link>
            <NearMeChip
              active={filters.near !== null}
              hrefFor={(near) => href(near ? { near, city: null, sort: "distance" } : withoutNear)}
            />
          </div>
          <div className="flex items-center gap-2">
          {/* Saved searches match on category and city, not a position. */}
          {!filters.near && <SaveSearchButton key={`${category}-${filters.city ?? ""}`} category={category} city={filters.city} />}
          <Menu
            // Includes the visible choice ("Newest"), so voice control can find the button by what it shows.
            label={t("browse.sortLabel", { sort: sortLabel })}
            buttonClassName="inline-flex h-8 items-center gap-2 rounded-full px-2 text-sm font-semibold text-subdued transition-colors hover:text-fg"
            trigger={
              <>
                {sortLabel}
                <ArrowDownWideNarrow className="size-4" aria-hidden />
              </>
            }
            items={SORTS.filter((s) => s.id !== "distance" || filters.near).map((s) => ({
              label: t(s.label),
              icon: s.id === filters.sort ? Check : undefined,
              href: href({ sort: s.id }),
            }))}
          />
          </div>
        </div>

        {results.items.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg bg-surface px-6 py-14 text-center">
            <p className="text-xl font-bold">
              {filtered ? t("browse.noMatch") : t("browse.empty", { category: label.toLowerCase() })}
            </p>
            <p className="mt-2 max-w-sm text-subdued">
              {filtered ? (filters.near ? t("browse.noneNear") : t("browse.tryOther")) : t("browse.beFirst")}
            </p>
            {filtered ? (
              <Link href={href({ city: null, verifiedOnly: false, ...withoutNear })} replace scroll={false} className={buttonStyles("outline", "sm", "mt-6")}>
                {t("browse.clear")}
              </Link>
            ) : (
              <Link href="/post?mode=classified" className={buttonStyles("primary", "sm", "mt-6")}>
                {t("browse.post")}
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="shelf-row shelf-wrap">
              {results.items.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
            {pages > 1 && (
              <nav aria-label={t("browse.pages")} className="mb-8 mt-6 flex items-center justify-center gap-3 text-sm text-subdued">
                {results.page > 1 ? (
                  <Link href={href({ page: results.page - 1 })} className={buttonStyles("outline", "sm")}>
                    {t("browse.previous")}
                  </Link>
                ) : null}
                <span className="tabular">{t("browse.pageOf", { page: results.page, pages })}</span>
                {results.page < pages ? (
                  <Link href={href({ page: results.page + 1 })} className={buttonStyles("outline", "sm")}>
                    {t("browse.next")}
                  </Link>
                ) : null}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
