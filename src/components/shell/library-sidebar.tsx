"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bookmark, FilePlus2, PackagePlus, Pin, Plus, Search, Store, X } from "lucide-react";
import type { Listing } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";
import { useLibrary, useSession } from "@/lib/session";
import { useApiData } from "@/lib/api/client";
import { Cover, SavedArt, ShopLogo } from "@/components/ui/cover";
import { Menu } from "@/components/ui/menu";
import { buttonStyles, chipStyles, iconButtonStyles } from "@/components/ui/button";

export type Filter = "saved" | "shops" | "posts" | null;

export interface Row {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  art: React.ReactNode;
  pinned?: boolean;
  at?: string;
}

const SIDEBAR_KEY = "sokoni:sidebar";

function toggleCollapsed() {
  const root = document.documentElement;
  const collapsed = root.dataset.sidebar !== "collapsed";
  if (collapsed) root.dataset.sidebar = "collapsed";
  else delete root.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded");
  } catch {}
}

export const LIBRARY_FILTERS: { id: Exclude<Filter, null>; label: MessageKey }[] = [
  { id: "saved", label: "library.filterSaved" },
  { id: "shops", label: "library.filterShops" },
  { id: "posts", label: "library.filterPosts" },
];

/** Rows for Your Library, shared by the desktop sidebar and the mobile /library page. */
export function useLibraryRows(filter: Filter, query: string) {
  const f = useFormat();
  const { t } = f;
  const library = useLibrary();
  const { me, myShop } = useSession();
  // Your ads load only when that filter is open; everything else came with the page.
  const myAds = useApiData<Listing[]>(me && filter === "posts" ? "/me/listings" : null);

  const savedRows: Row[] = library.saved.map(({ listing, at }) => ({
    key: `l-${listing.id}`,
    href: `/listing/${listing.id}`,
    title: listing.title,
    subtitle: `${f.price(listing.price, listing.currency)} · ${listing.location.city}`,
    art: <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-12" decorative />,
    at,
  }));

  const shopRows: Row[] = library.following.map(({ storefront: shop, at }) => ({
    key: `s-${shop.id}`,
    href: `/s/${shop.slug}`,
    title: shop.name,
    subtitle: t("library.shopRow", { city: shop.city.split(",")[0] }),
    art: <ShopLogo shop={shop} size={48} />,
    at,
  }));

  const pinned: Row[] = [
    {
      key: "saved",
      href: "/saved",
      title: t("library.filterSaved"),
      subtitle: t(library.saved.length === 1 ? "library.savedCount" : "library.savedCountMany", { count: library.saved.length }),
      art: <SavedArt className="size-12 rounded-[4px]" />,
      pinned: true,
    },
    ...(myShop
      ? [
          {
            key: "my-shop",
            href: `/s/${myShop.slug}`,
            title: myShop.name,
            subtitle: t("library.yourShop"),
            art: <ShopLogo shop={myShop} size={48} />,
            pinned: true,
          },
        ]
      : []),
  ];

  const postRows: Row[] = (myAds.data ?? []).map((listing) => ({
    key: `p-${listing.id}`,
    href: `/listing/${listing.id}`,
    title: listing.title,
    subtitle: t("library.myAd", { status: f.status(listing.status).toLowerCase() }),
    art: <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-12" decorative />,
  }));

  let rows: Row[];
  if (filter === "saved") rows = savedRows;
  else if (filter === "shops") rows = [...pinned.filter((r) => r.key === "my-shop"), ...shopRows];
  else if (filter === "posts") rows = postRows;
  else rows = [...pinned, ...[...shopRows, ...savedRows].sort((a, b) => ((a.at ?? "") < (b.at ?? "") ? 1 : -1))];

  const needle = query.trim().toLowerCase();
  if (needle) rows = rows.filter((r) => r.title.toLowerCase().includes(needle));

  const isEmpty = savedRows.length === 0 && shopRows.length === 0;
  return { rows, pinned, isEmpty, needle, signedIn: !!me, loadingPosts: myAds.loading };
}

export function LibrarySidebar() {
  const { t } = useFormat();
  const pathname = usePathname();
  const [filter, setFilter] = useState<Filter>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const { rows, pinned, isEmpty, needle, signedIn, loadingPosts } = useLibraryRows(filter, query);
  const myShop = pinned.some((r) => r.key === "my-shop");

  return (
    <aside aria-label={t("sidebar.label")} className="hidden min-h-0 flex-col overflow-hidden rounded-pane bg-canvas lg:flex">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3 collapsed:flex-col collapsed:px-2">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="group/lib flex h-10 min-w-0 items-center gap-3 rounded-full px-2 font-bold text-subdued transition-colors hover:text-fg"
          // Starts with the visible words, so voice control ("click Saved & following") finds it.
          aria-label={t("sidebar.toggle")}
        >
          <Bookmark className="size-6 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="truncate collapsed:hidden">{t("library.title")}</span>
        </button>
        <Menu
          label={t("sidebar.sell")}
          align="end"
          buttonClassName={`${buttonStyles("tinted", "sm", "h-8 shrink-0 pl-3 pr-4")} collapsed:w-8 collapsed:px-0`}
          trigger={
            <>
              <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              <span className="collapsed:hidden">{t("sidebar.sell")}</span>
            </>
          }
          items={[
            { label: t("top.post"), icon: FilePlus2, href: "/post?mode=classified" },
            { label: t("sidebar.addProduct"), icon: PackagePlus, href: "/post?mode=product" },
            ...(myShop ? [] : [{ label: t("menu.openShop"), icon: Store, href: "/onboarding" }]),
          ]}
        />
      </div>

      {signedIn && !isEmpty && (
        <div className="collapsed:hidden">
          <div className="flex gap-2 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none]">
            {filter && (
              <button type="button" onClick={() => setFilter(null)} aria-label={t("library.clearFilter")} className={chipStyles(false, "w-8 justify-center px-0")}>
                <X className="size-4" aria-hidden />
              </button>
            )}
            {LIBRARY_FILTERS
              .filter((f) => !filter || f.id === filter)
              .map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(filter === f.id ? null : f.id)}
                  className={chipStyles(filter === f.id)}
                >
                  {t(f.label)}
                </button>
              ))}
          </div>
          <div className="flex h-10 items-center px-2">
            {searching ? (
              <div className="flex h-8 flex-1 items-center gap-2 rounded-[4px] bg-surface-hi px-2">
                <Search className="size-4 text-subdued" aria-hidden />
                <label htmlFor="library-filter" className="sr-only">
                  {t("sidebar.search")}
                </label>
                <input
                  id="library-filter"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onBlur={() => !query && setSearching(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setQuery("");
                      setSearching(false);
                    }
                  }}
                  placeholder={t("sidebar.search")}
                  className="w-full bg-transparent text-sm text-fg placeholder:text-hint focus:outline-none"
                />
              </div>
            ) : (
              <button type="button" onClick={() => setSearching(true)} aria-label={t("sidebar.search")} className={iconButtonStyles("sm")}>
                <Search className="size-4" aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="pane-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {!signedIn ? (
          <div className="space-y-4 px-2 pt-2 collapsed:hidden">
            <PromptCard
              title={t("sidebar.signedOutTitle")}
              body={t("sidebar.signedOutBody")}
              href={`/signin?next=${encodeURIComponent(pathname)}`}
              cta={t("top.signIn")}
            />
          </div>
        ) : isEmpty && !filter ? (
          <div className="space-y-4 px-2 pt-2 collapsed:hidden">
            <PromptCard
              title={t("sidebar.saveTitle")}
              body={t("sidebar.saveBody")}
              href="/listings/FOR_SALE"
              cta={t("chat.browse")}
            />
            <PromptCard
              title={t("sidebar.followTitle")}
              body={t("sidebar.followBody")}
              href="/search"
              cta={t("sidebar.findShops")}
            />
          </div>
        ) : null}

        <ul className="flex flex-col">
          {(!signedIn ? [] : isEmpty && !filter ? pinned : rows).map((row) => {
            const active = pathname === row.href;
            return (
              <li key={row.key}>
                <Link
                  href={row.href}
                  title={row.title}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md p-2 transition-colors collapsed:justify-center ${
                    active ? "bg-tint-hi hover:bg-[rgb(255_255_255/0.14)]" : "hover:bg-tint"
                  }`}
                >
                  {row.art}
                  <span className="min-w-0 flex-1 collapsed:hidden">
                    <span className={`block truncate font-medium ${active ? "text-accent" : "text-fg"}`}>{row.title}</span>
                    <span className="flex items-center gap-1.5 truncate text-sm text-subdued">
                      {row.pinned && <Pin className="size-3.5 shrink-0 rotate-45 fill-accent text-accent" aria-label={t("library.pinned")} />}
                      <span className="truncate">{row.subtitle}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {needle && rows.length === 0 && (
          <p className="px-2 py-6 text-center text-sm text-subdued collapsed:hidden">Nothing saved matches “{query}”.</p>
        )}
        {filter === "posts" && rows.length === 0 && !needle && !loadingPosts && (
          <p className="px-2 py-6 text-sm text-subdued collapsed:hidden">
            {t("sidebar.noPosts")}{" "}
            <Link href="/post" className="font-bold text-fg underline-offset-2 hover:underline">
              {t("browse.post")}
            </Link>
          </p>
        )}
      </div>
    </aside>
  );
}

function PromptCard({ title, body, href, cta }: { title: string; body: string; href: string; cta: string }) {
  return (
    <div className="rounded-lg bg-surface px-5 py-4">
      <p className="font-bold text-fg">{title}</p>
      <p className="mt-2 text-sm text-fg">{body}</p>
      <Link href={href} className={buttonStyles("outline", "sm", "mt-5")}>
        {cta}
      </Link>
    </div>
  );
}
