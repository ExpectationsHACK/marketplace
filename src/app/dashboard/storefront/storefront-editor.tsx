"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, ImagePlus, Link2, Plus, Trash2 } from "lucide-react";
import type { Product, ShopStats, Storefront } from "@/lib/types";
import { useFormat, useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { Cover, ShopLogo } from "@/components/ui/cover";
import { uploadPhoto } from "@/lib/image";
import { buttonStyles, fieldHeight, iconButtonStyles, inputStyles, labelStyles } from "@/components/ui/button";
import { copyText } from "@/components/library-actions";
import { WhatsAppNumber } from "./whatsapp-number";
import { ProductImport } from "./product-import";
import { ShopStatsPanel } from "./shop-stats";
import { thumbOf } from "@/lib/photos";

// Only claims the product already makes; plan pricing and limits aren't decided yet.
const PLAN_COPY: Record<Storefront["plan"], { name: MessageKey; body: MessageKey }> = {
  FREE: { name: "hub.planFree", body: "hub.planFreeBody" },
  PRO: { name: "hub.planPro", body: "hub.planProBody" },
  BUSINESS: { name: "hub.planBusiness", body: "hub.planBusinessBody" },
};

export function StorefrontEditor({ storefront, catalog, stats }: { storefront: Storefront | null; catalog: Product[]; stats: ShopStats | null }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState(storefront?.name ?? "");
  const [bio, setBio] = useState(storefront?.bio ?? "");
  const [city, setCity] = useState(storefront?.city ?? "");
  const [domain, setDomain] = useState(storefront?.customDomain ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the saved values change on the server (after a save and refresh), take them
  // as the new baseline. A refresh caused by something else, like a stock toggle,
  // leaves these fields alone, so unsaved typing survives it.
  // Adjusted during render, per React's guidance for derived state.
  const key = storefront
    ? JSON.stringify([storefront.id, storefront.name, storefront.bio, storefront.city, storefront.customDomain ?? ""])
    : null;
  const [syncedKey, setSyncedKey] = useState(key);
  if (storefront && key !== syncedKey) {
    setSyncedKey(key);
    setName(storefront.name);
    setBio(storefront.bio);
    setCity(storefront.city);
    setDomain(storefront.customDomain ?? "");
  }

  if (!storefront) {
    return (
      <div className="flex flex-col items-center rounded-lg bg-surface px-6 py-14 text-center">
        <p className="text-xl font-bold">{t("hub.noShop")}</p>
        <p className="mt-1 max-w-sm text-subdued">{t("hub.noShopBody")}</p>
        <Link href="/onboarding" className={buttonStyles("primary", "sm", "mt-6")}>
          {t("menu.openShop")}
        </Link>
      </div>
    );
  }

  const dirty =
    name !== storefront.name || bio !== storefront.bio || city !== storefront.city;
  const plan = PLAN_COPY[storefront.plan];
  const shopUrl = `sokoni.africa/s/${storefront.slug}`;

  async function saveDetails(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api(`/storefronts/${encodeURIComponent(storefront!.id)}`, {
        method: "PATCH",
        body: { name: name.trim(), bio, city: city.trim() },
      });
      toast(t("hub.detailsSaved"));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, t("hub.shopSaveFailed")));
    } finally {
      setSaving(false);
    }
  }

  async function saveDomain(event: React.FormEvent) {
    event.preventDefault();
    const value = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    setDomain(value);
    try {
      await api(`/storefronts/${encodeURIComponent(storefront!.id)}`, { method: "PATCH", body: { customDomain: value || null } });
      toast(value ? t("hub.domainReserved", { domain: value }) : t("hub.domainRemoved"));
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, t("hub.domainFailed")));
    }
  }

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <ShopLogo shop={storefront} size={56} />
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold tracking-[-0.02em]">{storefront.name}</h2>
            <button
              type="button"
              onClick={() => copyText(`https://${shopUrl}`)}
              className="inline-flex items-center gap-1.5 text-sm text-subdued hover:text-fg"
            >
              <Link2 className="size-4" aria-hidden />
              {shopUrl}
              <span className="sr-only">{t("hub.copyLink")}</span>
            </button>
          </div>
        </div>
        <Link href={`/s/${storefront.slug}`} className={buttonStyles("outline", "sm")}>
          {t("hub.viewLiveShop")}
          <ExternalLink className="-mr-1 size-4" aria-hidden />
        </Link>
      </div>

      {stats && <ShopStatsPanel stats={stats} />}

      <div className="grid grid-cols-1 gap-10 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={saveDetails} aria-labelledby="details-heading" className="max-w-2xl">
          <h3 id="details-heading" className="text-xl font-bold">
            {t("hub.shopDetails")}
          </h3>
          <div className="mt-5 space-y-5">
            <div>
              <label htmlFor="shop-name" className={labelStyles}>
                {t("hub.shopName")}
              </label>
              <input
                id="shop-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!name.trim() || undefined}
                className={`${inputStyles} ${fieldHeight}`}
              />
            </div>
            <div>
              <label htmlFor="shop-bio" className={labelStyles}>
                {t("hub.bio")}
              </label>
              <textarea
                id="shop-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={4}
                maxLength={280}
                className={`${inputStyles} resize-y py-3`}
              />
              <p className="tabular mt-1.5 text-right text-xs text-subdued">{bio.length}/280</p>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="shop-city" className={labelStyles}>
                  {t("post.city")}
                </label>
                <input id="shop-city" value={city} onChange={(e) => setCity(e.target.value)} className={`${inputStyles} ${fieldHeight}`} />
              </div>
            </div>
            <ShopImages storefront={storefront} />
            <WhatsAppNumber storefront={storefront} />
            {error && <p className="text-sm text-negative">{error}</p>}
            <button type="submit" disabled={saving || !dirty || !name.trim()} className={buttonStyles("primary", "md")}>
              {saving ? t("hub.saving") : dirty ? t("hub.saveChanges") : t("action.saved")}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          <section aria-labelledby="plan-heading" className="rounded-lg bg-surface p-5">
            <h3 id="plan-heading" className="font-bold">
              {t(plan.name)}
            </h3>
            <p className="mt-2 text-sm text-subdued">{t(plan.body)}</p>
            {storefront.plan !== "BUSINESS" && (
              <p className="mt-3 text-sm text-subdued">{t("hub.planChanges")}</p>
            )}
          </section>

          <form onSubmit={saveDomain} aria-labelledby="domain-heading" className="rounded-lg bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 id="domain-heading" className="font-bold">
                {t("hub.customDomain")}
              </h3>
              {storefront.domainStatus === "PENDING" && (
                <span className="rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-warning">{t("hub.pending")}</span>
              )}
            </div>
            <p className="mt-2 text-sm text-subdued">
              {t("hub.domainBody")}
            </p>
            <label htmlFor="shop-domain" className="sr-only">
              {t("hub.domain")}
            </label>
            <input
              id="shop-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="yourshop.com"
              className={`${inputStyles} mt-4 h-10 text-sm`}
            />
            <button type="submit" className={buttonStyles("outline", "sm", "mt-3")}>
              {storefront.customDomain ? t("hub.updateDomain") : t("hub.reserveDomain")}
            </button>
          </form>
        </div>
      </div>

      <section aria-labelledby="catalog-heading">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 id="catalog-heading" className="text-xl font-bold">
            {t("hub.catalog")} <span className="tabular text-subdued">{catalog.length}</span>
          </h3>
          <Link href="/post?mode=product" className={buttonStyles("primary", "sm")}>
            <Plus className="-ml-1 size-4" strokeWidth={3} aria-hidden />
            {t("hub.addProduct")}
          </Link>
        </div>
        <div className="mb-4">
          <ProductImport storefrontId={storefront.id} defaultCurrency={catalog[0]?.currency ?? "NGN"} />
        </div>
        {catalog.length === 0 ? (
          <p className="rounded-lg bg-surface p-6 text-subdued">
            {t("hub.noProducts")}{" "}
            <Link href="/post?mode=product" className="font-bold text-fg hover:underline">
              {t("hub.addFirst")}
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg bg-surface">
            {catalog.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * Logo and cover, each saved the moment it's uploaded (or removed); they
 * aren't part of the details form. Until they're set, the shop uses its
 * generated monogram and the catalog-texture banner.
 */
function ShopImages({ storefront }: { storefront: Storefront }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<"logoUrl" | "coverUrl" | null>(null);

  async function save(field: "logoUrl" | "coverUrl", file: File | null) {
    setBusy(field);
    try {
      const value = file ? await uploadPhoto(file) : null;
      await api(`/storefronts/${encodeURIComponent(storefront.id)}`, { method: "PATCH", body: { [field]: value } });
      const logo = field === "logoUrl";
      toast(t(value ? (logo ? "hub.logoUpdated" : "hub.coverUpdated") : logo ? "hub.logoRemoved" : "hub.coverRemoved"));
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, t("hub.imageFailed")));
    } finally {
      setBusy(null);
    }
  }

  const slot = (field: "logoUrl" | "coverUrl", labels: { change: MessageKey; upload: MessageKey }, preview: React.ReactNode) => {
    const id = `shop-${field}`;
    const has = Boolean(storefront[field]);
    return (
      <div className="flex items-center gap-4">
        {preview}
        <div className="flex flex-wrap gap-2">
          <label htmlFor={id} className={buttonStyles("outline", "sm", `cursor-pointer has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--color-fg)] ${busy ? "pointer-events-none opacity-60" : ""}`)}>
            <ImagePlus className="-ml-1 size-4" aria-hidden />
            {busy === field ? t("photos.uploading") : t(has ? labels.change : labels.upload)}
            <input
              id={id}
              type="file"
              accept="image/*"
              disabled={busy !== null}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void save(field, file);
              }}
            />
          </label>
          {has && (
            <button type="button" disabled={busy !== null} onClick={() => save(field, null)} className={buttonStyles("ghost", "sm", "px-2")}>
              {t("hub.remove")}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <fieldset className="space-y-4">
      <legend className={labelStyles}>{t("hub.logoAndCover")}</legend>
      {slot("logoUrl", { change: "hub.changeLogo", upload: "hub.uploadLogo" }, <ShopLogo shop={storefront} size={64} />)}
      {slot(
        "coverUrl",
        { change: "hub.changeCover", upload: "hub.uploadCover" },
        storefront.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded photo, served from /uploads
          <img src={thumbOf(storefront.coverUrl)} alt="" className="h-16 w-28 shrink-0 rounded-md object-cover" />
        ) : (
          <span aria-hidden className="flex h-16 w-28 shrink-0 items-center justify-center rounded-md bg-tint text-xs text-subdued">
            {t("hub.noCover")}
          </span>
        ),
      )}
      <p className="text-sm text-subdued">{t("hub.coverHint")}</p>
    </fieldset>
  );
}

function ProductRow({ product }: { product: Product }) {
  const f = useFormat();
  const t = f.t;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [price, setPrice] = useState(String(product.price));
  const [busy, setBusy] = useState(false);

  async function update(patch: Partial<Pick<Product, "inStock" | "price">>, done: string) {
    setBusy(true);
    try {
      await api(`/products/${encodeURIComponent(product.id)}`, { method: "PATCH", body: patch });
      toast(done);
      router.refresh();
      return true;
    } catch (err) {
      toast(errorMessage(err, t("hub.notSaved")));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api(`/products/${encodeURIComponent(product.id)}`, { method: "DELETE" });
      toast(t("hub.deleted", { title: product.title }));
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, t("hub.deleteFailed")));
      setBusy(false);
      setConfirming(false);
    }
  }

  async function toggleStock() {
    await update(
      { inStock: !product.inStock },
      t(product.inStock ? "hub.markedOut" : "hub.backInStock", { title: product.title }),
    );
  }

  async function savePrice(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(price);
    if (!Number.isFinite(value) || value < 0) return;
    if (await update({ price: Math.round(value) }, t("hub.priceUpdated"))) setEditing(false);
  }

  return (
    <li className="flex flex-wrap items-center gap-4 p-3 sm:px-4">
      <Cover seed={product.id} image={product.images[0]} title={product.title} category={product.category} className="size-12 shrink-0" decorative />
      <div className="min-w-0 flex-1">
        <Link href={`/product/${product.id}`} className="block truncate font-semibold hover:underline">
          {product.title}
        </Link>
        <p className="truncate text-sm text-subdued">{product.category}</p>
      </div>

      {editing ? (
        <form onSubmit={savePrice} className="flex items-center gap-2">
          <label htmlFor={`price-${product.id}`} className="sr-only">
            {t("hub.priceIn", { currency: product.currency })}
          </label>
          <input
            id={`price-${product.id}`}
            type="number"
            min={0}
            inputMode="numeric"
            autoFocus
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={`${inputStyles} tabular h-9 w-32 text-sm`}
          />
          <button type="submit" className={buttonStyles("primary", "sm")}>
            {t("action.save")}
          </button>
          <button
            type="button"
            onClick={() => {
              setPrice(String(product.price));
              setEditing(false);
            }}
            className={buttonStyles("ghost", "sm", "px-2")}
          >
            {t("action.cancel")}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="tabular rounded-full px-3 py-1 text-sm text-fg transition-colors hover:bg-tint"
          aria-label={t("hub.editPrice", { title: product.title, price: f.price(product.price, product.currency) })}
        >
          {f.price(product.price, product.currency)}
        </button>
      )}

      <button
        type="button"
        role="switch"
        aria-checked={product.inStock}
        disabled={busy}
        onClick={toggleStock}
        className="flex items-center gap-2 text-sm text-subdued"
      >
        <span
          aria-hidden
          className={`relative h-5 w-9 rounded-full transition-colors ${product.inStock ? "bg-accent" : "bg-faint"}`}
        >
          <span
            className={`absolute top-0.5 size-4 rounded-full bg-black transition-transform duration-150 ${
              product.inStock ? "translate-x-[1.125rem]" : "translate-x-0.5"
            }`}
          />
        </span>
        <span className="w-[5.5rem] text-left">{product.inStock ? t("hub.inStock") : t("hub.outOfStock")}</span>
      </button>

      {confirming ? (
        <div role="group" aria-label={t("hub.deleteQ", { title: product.title })} className="flex items-center gap-2">
          <span className="text-sm text-fg">{t("hub.deleteForGood")}</span>
          <button type="button" disabled={busy} onClick={remove} className={buttonStyles("outline", "sm", "text-negative")}>
            {t("action.delete")}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={buttonStyles("ghost", "sm", "px-2")}>
            {t("hub.keep")}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} aria-label={t("hub.deleteNamed", { title: product.title })} className={iconButtonStyles("sm")}>
          <Trash2 className="size-4" aria-hidden />
        </button>
      )}
    </li>
  );
}
