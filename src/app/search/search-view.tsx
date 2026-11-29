"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { CategoryInfo, Listing, Product, PublicUser, SearchResult, SearchType, Storefront, TopResult } from "@/lib/types";

import { Cover, ShopArt } from "@/components/ui/cover";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles, chipStyles, iconButtonStyles } from "@/components/ui/button";
import { BrowseTile } from "@/components/browse-tile";
import { ListingCard } from "@/components/listing-card";
import { ProductCard } from "@/components/product-card";
import { ShopCard } from "@/components/shop-card";
import { Shelf, pagePad } from "@/components/shelf";
import { FollowButton, SaveButton } from "@/components/library-actions";
import { SaveSearchButton } from "@/components/alerts";
import { useFormat, useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

const TYPE_LABEL: Record<SearchType, MessageKey> = {
  all: "search.all",
  listings: "search.listings",
  products: "search.products",
  shops: "search.shops",
  sellers: "search.sellers",
};

function hrefFor(q: string, type: SearchType) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (type !== "all") params.set("type", type);
  const s = params.toString();
  return s ? `/search?${s}` : "/search";
}

export function SearchView({
  q,
  type,
  browse,
  result,
}: {
  q: string;
  type: SearchType;
  /** Set when nothing is typed: the Browse-all grid. */
  browse?: { categories: CategoryInfo[]; shops: Storefront[] };
  result?: SearchResult;
}) {
  const t = useT();
  const listings = result?.listings ?? [];
  const shops = result?.shops ?? [];
  const sellers = result?.sellers ?? [];
  const products = result?.products ?? [];
  const nothing = q && listings.length + products.length + shops.length + sellers.length === 0;

  return (
    <div className={`${pagePad} pb-6 pt-4 sm:pt-6`}>
      <MobileSearchField q={q} type={type} />

      {browse ? (
        <section aria-labelledby="browse-all">
          <h1 id="browse-all" className="mb-4 text-2xl font-bold tracking-[-0.02em]">
            {t("search.browseAll")}
          </h1>
          <div className="grid grid-cols-2 gap-4 @3xl/main:grid-cols-3 @6xl/main:grid-cols-4">
            {browse.categories.map((cat) => (
              <BrowseTile key={cat.key} category={cat.key} count={cat.liveCount} />
            ))}
          </div>
          <div className="mt-10">
            <Shelf title={t("search.shops")} href="/search?type=shops" kind="shops">
              {browse.shops.map((s) => (
                <ShopCard key={s.id} storefront={s} />
              ))}
            </Shelf>
          </div>
        </section>
      ) : (
        <>
          <h1 className="sr-only">{q ? t("search.resultsFor", { q }) : t(TYPE_LABEL[type])}</h1>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={t("search.resultType")} className="flex min-w-0 gap-2 overflow-x-auto [scrollbar-width:none]">
            {(Object.keys(TYPE_LABEL) as SearchType[]).map((kind) => (
              <Link
                key={kind}
                href={hrefFor(q, kind)}
                replace
                scroll={false}
                aria-current={kind === type ? "page" : undefined}
                className={chipStyles(kind === type)}
              >
                {t(TYPE_LABEL[kind])}
              </Link>
            ))}
          </nav>
          {q && <SaveSearchButton key={q} q={q} />}
          </div>

          {result?.closeMatches && (
            <p role="status" className="mb-6 text-subdued">
              {t("search.closeMatches", { q })}
            </p>
          )}

          {nothing ? (
            <div className="flex flex-col items-center py-16 text-center">
              <p className="text-2xl font-bold">{t("search.noResults", { q })}</p>
              <p className="mt-3 max-w-md text-subdued">{t("search.noResultsHint")}</p>
              <Link href="/post?mode=classified" className={buttonStyles("primary", "md", "mt-8")}>
                {t("search.postWanted")}
              </Link>
            </div>
          ) : type === "all" ? (
            <AllResults q={q} top={result?.topResult ?? null} listings={listings} products={products} shops={shops} sellers={sellers} />
          ) : (
            <section>
              {type === "listings" &&
                (listings.length ? (
                  <div className="shelf-row shelf-wrap">
                    {listings.map((l) => (
                      <ListingCard key={l.id} listing={l} />
                    ))}
                  </div>
                ) : (
                  <EmptyType label={t("search.emptyListings")} q={q} />
                ))}
              {type === "products" &&
                (products.length ? (
                  <div className="shelf-row shelf-wrap">
                    {products.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                ) : (
                  <EmptyType label={t("search.emptyProducts")} q={q} />
                ))}
              {type === "shops" &&
                (shops.length ? (
                  <div className="shelf-row shelf-wrap">
                    {shops.map((s) => (
                      <ShopCard key={s.id} storefront={s} />
                    ))}
                  </div>
                ) : (
                  <EmptyType label={t("search.emptyShops")} q={q} />
                ))}
              {type === "sellers" &&
                (sellers.length ? (
                  <div className="shelf-row shelf-wrap">
                    {sellers.map((u) => (
                      <PersonCard key={u.id} user={u} />
                    ))}
                  </div>
                ) : (
                  <EmptyType label={t("search.emptySellers")} q={q} />
                ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function EmptyType({ label, q }: { label: string; q: string }) {
  const t = useT();
  return <p className="py-10 text-subdued">{t("search.emptyType", { label, q })}</p>;
}

function AllResults({
  q,
  top,
  listings,
  products,
  shops,
  sellers,
}: {
  q: string;
  top: TopResult | null;
  listings: Listing[];
  products: Product[];
  shops: Storefront[];
  sellers: PublicUser[];
}) {
  const f = useFormat();
  const { t } = f;
  return (
    <>
      <div className="mb-10 grid grid-cols-1 gap-6 @4xl/main:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {top && (
          <section aria-labelledby="top-result">
            <h2 id="top-result" className="mb-3 text-2xl font-bold tracking-[-0.02em]">
              {t("search.topResult")}
            </h2>
            <TopResultCard result={top} />
          </section>
        )}
        {listings.length > 0 && (
          <section aria-labelledby="listing-results" className="min-w-0">
            <h2 id="listing-results" className="mb-3 text-2xl font-bold tracking-[-0.02em]">
              <Link href={hrefFor(q, "listings")} className="hover:underline">
                {t("search.listings")}
              </Link>
            </h2>
            <ul>
              {listings.slice(0, 4).map((l) => {
                const { seller } = l;
                return (
                  <li key={l.id}>
                    <Link
                      href={`/listing/${l.id}`}
                      className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[4px] p-2 transition-colors hover:bg-tint"
                    >
                      <Cover seed={l.id} image={l.images[0]} title={l.title} category={l.category} className="size-10" decorative />
                      <span className="min-w-0">
                        <span className="block truncate text-fg">{l.title}</span>
                        <span className="flex items-center gap-1 truncate text-sm text-subdued">
                          {seller.verified && <VerifiedBadge size={13} label={t("verified.seller")} />}
                          {seller.name} · {l.location.city}
                        </span>
                      </span>
                      <span className="tabular text-sm text-subdued">{f.price(l.price, l.currency)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {products.length > 0 && (
        <Shelf title={t("search.products")} href={hrefFor(q, "products")}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </Shelf>
      )}
      {shops.length > 0 && (
        <Shelf title={t("search.shops")} href={hrefFor(q, "shops")}>
          {shops.map((s) => (
            <ShopCard key={s.id} storefront={s} />
          ))}
        </Shelf>
      )}
      {sellers.length > 0 && (
        <Shelf title={t("search.sellers")} href={hrefFor(q, "sellers")}>
          {sellers.map((u) => (
            <PersonCard key={u.id} user={u} />
          ))}
        </Shelf>
      )}
      {listings.length > 4 && (
        <Shelf title={t("search.moreListings")} href={hrefFor(q, "listings")}>
          {listings.slice(4).map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </Shelf>
      )}
    </>
  );
}

function TopResultCard({ result }: { result: TopResult }) {
  const f = useFormat();
  const { t } = f;
  const base = "group relative block rounded-lg bg-surface p-5 transition-colors duration-200 hover:bg-surface-hi";
  const pill = "mt-2 inline-flex rounded-full bg-canvas px-3 py-1 text-sm font-bold text-fg";
  const stretched =
    "after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-fg";

  if (result.kind === "listing") {
    const { listing } = result;
    return (
      <article className={base}>
        <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-24 shadow-[0_8px_24px_rgb(0_0_0/0.5)]" decorative />
        <h3 className="mt-5 line-clamp-2 text-[2rem] font-bold leading-tight tracking-[-0.03em]">
          <Link href={`/listing/${listing.id}`} className={stretched}>
            {listing.title}
          </Link>
        </h3>
        <p className="tabular mt-1 text-subdued">
          {f.price(listing.price, listing.currency)} · {listing.seller.name}
        </p>
        <span className={pill}>{t("search.tagListing")}</span>
        <div className="absolute bottom-5 right-5">
          <SaveButton listing={listing} variant="corner" />
        </div>
      </article>
    );
  }
  if (result.kind === "product") {
    const { product } = result;
    return (
      <article className={base}>
        <Cover seed={product.id} image={product.images[0]} title={product.title} category={product.category} className="size-24 shadow-[0_8px_24px_rgb(0_0_0/0.5)]" decorative />
        <h3 className="mt-5 line-clamp-2 text-[2rem] font-bold leading-tight tracking-[-0.03em]">
          <Link href={`/product/${product.id}`} className={stretched}>
            {product.title}
          </Link>
        </h3>
        <p className="tabular mt-1 text-subdued">
          {f.price(product.price, product.currency)}
          {!product.inStock && " · Out of stock"}
        </p>
        <span className={pill}>{t("search.tagProduct")}</span>
      </article>
    );
  }
  if (result.kind === "shop") {
    const { shop } = result;
    return (
      <article className={base}>
        <div className="size-24">
          <ShopArt seed={shop.id} name={shop.name} image={shop.logoUrl} square className="shadow-[0_8px_24px_rgb(0_0_0/0.5)]" />
        </div>
        <h3 className="mt-5 flex items-center gap-2 text-[2rem] font-bold leading-tight tracking-[-0.03em]">
          <Link href={`/s/${shop.slug}`} className={`line-clamp-2 ${stretched}`}>
            {shop.name}
          </Link>
          {shop.isVerified && <VerifiedBadge size={24} label={t("verified.shop")} />}
        </h3>
        <p className="mt-1 text-subdued">{shop.city}</p>
        <span className={pill}>{t("search.tagShop")}</span>
        <div className="absolute bottom-5 right-5">
          <FollowButton storefront={shop} />
        </div>
      </article>
    );
  }
  const { user } = result;
  return (
    <article className={base}>
      <div className="size-24">
        <ShopArt seed={user.id} name={user.name} image={user.avatarUrl} className="shadow-[0_8px_24px_rgb(0_0_0/0.5)]" />
      </div>
      <h3 className="mt-5 flex items-center gap-2 text-[2rem] font-bold leading-tight tracking-[-0.03em]">
        <Link href={`/profile/${user.id}`} className={stretched}>
          {user.name}
        </Link>
        {user.verified && <VerifiedBadge size={24} label={t("verified.id")} />}
      </h3>
      <p className="mt-1 text-subdued">{t("trust.score", { score: user.trustScore })}</p>
      <span className={pill}>{t("search.tagSeller")}</span>
    </article>
  );
}

function PersonCard({ user }: { user: PublicUser }) {
  const t = useT();
  return (
    <article className="group relative rounded-card p-3 transition-colors duration-200 hover:bg-tint">
      <ShopArt seed={user.id} name={user.name} image={user.avatarUrl} className="mb-3 shadow-[0_8px_24px_rgb(0_0_0/0.5)]" />
      <h3 className="flex items-center gap-1.5 font-semibold">
        <Link
          href={`/profile/${user.id}`}
          className="truncate after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-fg"
        >
          {user.name}
        </Link>
        {user.verified && <VerifiedBadge size={16} label={t("verified.id")} />}
      </h3>
      <p className="mt-1 text-sm text-subdued">{t("search.sellerTrust", { score: user.trustScore })}</p>
    </article>
  );
}

/** The top-bar search is desktop-only; on phones the search page carries its own field. */
function MobileSearchField({ q, type }: { q: string; type: SearchType }) {
  const t = useT();
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [synced, setSynced] = useState(q);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  if (q !== synced) {
    setSynced(q);
    setValue(q);
  }
  function go(next: string, immediate = false) {
    clearTimeout(timer.current);
    const nav = () => router.replace(hrefFor(next.trim(), type), { scroll: false });
    if (immediate) nav();
    else timer.current = setTimeout(nav, 250);
  }
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(value, true);
      }}
      className="relative mb-6 lg:hidden"
    >
      <p aria-hidden className="mb-4 text-2xl font-bold">
        {t("search.title")}
      </p>
      <label htmlFor="mobile-search" className="sr-only">
        {t("top.searchLabel")}
      </label>
      <Search className="pointer-events-none absolute bottom-3 left-3 size-6 text-black" aria-hidden />
      <input
        id="mobile-search"
        type="search"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          go(e.target.value);
        }}
        placeholder={t("top.searchPlaceholder")}
        className="h-12 w-full rounded-[4px] bg-fg pl-12 pr-12 text-base font-semibold text-black placeholder:font-normal placeholder:text-[#555] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label={t("top.clearSearch")}
          onClick={() => {
            setValue("");
            go("", true);
          }}
          className={iconButtonStyles("md", "absolute bottom-0 right-0 text-black hover:text-black")}
        >
          <X className="size-5" aria-hidden />
        </button>
      )}
    </form>
  );
}
