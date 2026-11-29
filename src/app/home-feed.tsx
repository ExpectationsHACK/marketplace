"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Plus, Search, ShieldCheck, Store } from "lucide-react";
import { InstallBanner } from "@/components/pwa/install";
import { useFormat } from "@/lib/i18n/client";
import type { CategoryInfo, Listing, Storefront } from "@/lib/types";
import { useLibrary, useSession } from "@/lib/session";
import { Cover } from "@/components/ui/cover";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { WhatsAppGlyph } from "@/components/whatsapp-button";
import { buttonStyles } from "@/components/ui/button";
import { ListingCard } from "@/components/listing-card";
import { ShopCard } from "@/components/shop-card";
import { Shelf } from "@/components/shelf";

interface Tile {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  color: string;
  art: ReactNode;
}

// Deep green wash: reads as "market", and sits behind every category color.
const DEFAULT_TINT = "#0f5132";

export function HomeFeed({
  listings,
  shops,
  categories,
}: {
  /** The newest live listings. */
  listings: Listing[];
  shops: Storefront[];
  categories: CategoryInfo[];
}) {
  const f = useFormat();
  const { t } = f;
  const { myShop } = useSession();
  const library = useLibrary();
  const [hoverTint, setHoverTint] = useState<string | null>(null);

  const homeCity = (myShop?.city ?? "Lagos").split(",")[0];

  // --- Category tiles: the fastest way in, with live counts -------------------
  const tiles: Tile[] = categories.map((cat) => ({
    key: cat.key,
    href: `/listings/${cat.key}`,
    title: f.category(cat.key),
    subtitle: t(cat.liveCount === 1 ? "browse.listing" : "browse.listings", { count: f.number(cat.liveCount) }),
    color: cat.color,
    art: <Cover seed={cat.key} title={cat.label} category={cat.key} color={cat.color} className="size-full" rounded="" decorative />,
  }));
  const tint = hoverTint ?? DEFAULT_TINT;

  // --- Shelves --------------------------------------------------------------
  // Featured picks first, then the rest by seller trust — matches the shelf's promise.
  const featured = [...listings]
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.seller.trustScore - a.seller.trustScore)
    .slice(0, 8);
  const fresh = [...listings].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const nearby = listings.filter((l) => l.location.city === homeCity);
  const hire = listings.filter((l) => l.category === "SERVICES" || l.category === "GIGS");
  const recentlyViewed = library.recent;
  const followed = library.following.map((f) => f.storefront);
  return (
    <div className="relative isolate">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[20.75rem] transition-[background-color] duration-700 ease-out-expo"
        style={{ backgroundColor: tint }}
      >
        <div className="h-full bg-gradient-to-b from-black/55 to-canvas" />
      </div>

      <div className="px-4 pt-6 sm:px-6 sm:pt-10">
        <InstallBanner />
        <h1 className="max-w-3xl text-[clamp(2rem,5cqi,3.5rem)] font-black leading-[1.05] tracking-[-0.035em] text-fg [text-wrap:balance]">
          {t("home.title")}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-fg/80 sm:text-lg">
          {t("home.lede")}
        </p>

        <Link
          href="/search"
          className="mt-5 flex h-12 items-center gap-3 rounded-full bg-fg px-4 text-[#555] lg:hidden"
        >
          <Search className="size-5 text-black" aria-hidden />
          {t("top.searchPlaceholder")}
        </Link>

        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-fg">
          <li className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-accent" aria-hidden />
            {t("home.trust")}
          </li>
          <li className="flex items-center gap-2">
            <VerifiedBadge size={18} label={null} />
            {t("home.verified")}
          </li>
          <li className="flex items-center gap-2">
            <WhatsAppGlyph className="size-5" />
            {t("home.whatsapp")}
          </li>
        </ul>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/post" className={buttonStyles("primary", "md")}>
            <Plus className="-ml-1 size-5" strokeWidth={2.5} aria-hidden />
            {t("top.post")}
          </Link>
          <Link href={myShop ? `/s/${myShop.slug}` : "/onboarding"} className={buttonStyles("outline", "md")}>
            <Store className="-ml-1 size-5" aria-hidden />
            {myShop ? t("home.yourShop") : t("home.openShop")}
          </Link>
        </div>

        <h2 className="mt-10 text-2xl font-bold tracking-[-0.02em]">{t("home.byCategory")}</h2>
        <ul className="mt-4 grid grid-cols-2 gap-2 @2xl/main:grid-cols-3" onMouseLeave={() => setHoverTint(null)}>
          {tiles.map((tile) => (
            <li key={tile.key}>
              <Link
                href={tile.href}
                onMouseEnter={() => setHoverTint(tile.color)}
                onFocus={() => setHoverTint(tile.color)}
                className="group flex h-16 items-center gap-3 overflow-hidden rounded-md bg-tint pr-3 transition-colors duration-200 hover:bg-tint-hi"
              >
                <span className="size-16 shrink-0 overflow-hidden">{tile.art}</span>
                <span className="min-w-0">
                  <span className="block truncate font-bold leading-tight text-fg">{tile.title}</span>
                  <span className="tabular block text-sm text-subdued">{tile.subtitle}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-9">
          {recentlyViewed.length > 0 && (
            <div data-kind="mixed">
              <Shelf title={t("home.recent")}>
                {recentlyViewed.map((entry) =>
                  entry.kind === "listing" ? (
                    <ListingCard key={`l-${entry.id}`} listing={entry.listing} />
                  ) : (
                    <ShopCard key={`s-${entry.id}`} storefront={entry.storefront} />
                  ),
                )}
              </Shelf>
            </div>
          )}

          {featured.length > 0 && (
            <Shelf title={t("home.featured")} subtitle={t("home.featuredSub")} kind="listings">
              {featured.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </Shelf>
          )}

          <Shelf title={t("home.shops")} href="/search?type=shops" kind="shops">
            {shops.map((s) => (
              <ShopCard key={s.id} storefront={s} />
            ))}
          </Shelf>

          <Shelf title={t("home.fresh")} kind="listings">
            {fresh.slice(0, 10).map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </Shelf>

          {nearby.length > 0 && (
            <Shelf title={t("home.near", { city: homeCity })} href={`/search?q=${encodeURIComponent(homeCity)}`} kind="listings">
              {nearby.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </Shelf>
          )}

          {followed.length > 0 && (
            <Shelf title={t("home.followed")} kind="shops">
              {followed.map((s) => (
                <ShopCard key={s.id} storefront={s} />
              ))}
            </Shelf>
          )}

          {hire.length > 0 && (
            <Shelf title={t("home.services")} href="/listings/SERVICES" kind="listings">
              {hire.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </Shelf>
          )}

          {!myShop && (
            <section className="mb-8 flex flex-col items-start gap-5 rounded-lg bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <Store className="size-10 shrink-0 text-accent" strokeWidth={1.5} aria-hidden />
                <div>
                  <h2 className="text-xl font-bold text-fg">{t("home.shopPitch")}</h2>
                  <p className="mt-1 max-w-prose text-subdued">
                    {t("home.shopPitchBody")}
                  </p>
                </div>
              </div>
              <Link href="/onboarding" className={buttonStyles("primary", "md")}>
                {t("home.openShop")}
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
