"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, FilePlus2, PackagePlus } from "lucide-react";
import type { Category, Listing, Product } from "@/lib/types";
import { categories } from "@/lib/categories";
import { CURRENCIES } from "@/lib/format";
import { useFormat } from "@/lib/i18n/client";
import { useSession } from "@/lib/session";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { Cover } from "@/components/ui/cover";
import { TrustRing } from "@/components/ui/trust-ring";
import { buttonStyles, chipStyles, fieldHeight, inputStyles, labelStyles } from "@/components/ui/button";
import { WizardDone, WizardFrame } from "@/components/wizard-frame";
import { PhotoPicker } from "@/components/photo-picker";

export type Mode = "choose" | "classified" | "product";

const PRODUCT_CATEGORIES = ["Fabric", "Ready to Wear", "Accessories", "Sneakers", "Streetwear", "Skincare", "Haircare", "General"];

export function PostWizard({ initialMode }: { initialMode: Mode }) {
  // The page only renders signed in (it redirects otherwise).
  const { me, myShop: storefront } = useSession();
  const f = useFormat();
  const { t } = f;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [category, setCategory] = useState<Category>("FOR_SALE");
  const [productCategory, setProductCategory] = useState("General");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [city, setCity] = useState(storefront?.city.split(",")[0] ?? "");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Listing | Product | null>(null);

  const priceNumber = price === "" ? undefined : Number(price);
  const priceOk = mode === "product" ? priceNumber !== undefined && priceNumber >= 0 : priceNumber === undefined || priceNumber >= 0;
  const valid = title.trim().length > 2 && description.trim().length > 9 && priceOk && (mode !== "classified" || city.trim().length > 1);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid || uploading) return;
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "classified") {
        setCreated(
          await api<Listing>("/listings", {
            method: "POST",
            body: {
              category,
              title: title.trim(),
              description: description.trim(),
              ...(priceNumber !== undefined ? { price: Math.round(priceNumber) } : {}),
              currency,
              city: city.trim(),
              images: photos,
            },
          }),
        );
      } else if (storefront) {
        setCreated(
          await api<Product>(`/storefronts/${encodeURIComponent(storefront.id)}/products`, {
            method: "POST",
            body: {
              title: title.trim(),
              price: Math.round(priceNumber ?? 0),
              currency,
              category: productCategory,
              description: description.trim(),
              images: photos,
            },
          }),
        );
      }
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, t("post.publishFailed")));
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setCreated(null);
    setTitle("");
    setDescription("");
    setPrice("");
    setPhotos([]);
    setTouched(false);
  }

  if (created) {
    const isListing = "sellerId" in created;
    return (
      <div className="mx-auto max-w-md">
        <WizardDone title={isListing ? t("post.liveTitle") : t("post.addedTitle")}>
          <p className="mt-3 text-subdued">
            {t("post.liveBody", { title: created.title })}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href={isListing ? `/listing/${created.id}` : `/s/${storefront?.slug ?? ""}`}
              className={buttonStyles("primary", "md")}
            >
              {isListing ? t("post.viewListing") : t("post.viewShop")}
            </Link>
            <button type="button" onClick={reset} className={buttonStyles("outline", "md")}>
              {t("post.another")}
            </button>
          </div>
        </WizardDone>
      </div>
    );
  }

  if (mode === "choose") {
    const options = [
      {
        id: "classified" as const,
        icon: FilePlus2,
        title: t("post.listingTitle"),
        body: t("post.listingBody"),
      },
      {
        id: "product" as const,
        icon: PackagePlus,
        title: t("post.productTitle"),
        body: storefront ? t("post.productBody", { shop: storefront.name }) : t("post.productNoShop"),
      },
    ];
    return (
      <div className="max-w-2xl">
        <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("post.what")}</h1>
        <p className="mt-2 text-subdued">{t("post.whatBody")}</p>
        <ul className="mt-8 space-y-2">
          {options.map(({ id, icon: Icon, title: optionTitle, body }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setMode(id)}
                className="group flex w-full items-center gap-4 rounded-lg bg-surface p-5 text-left transition-colors hover:bg-surface-hi"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-tint-hi">
                  <Icon className="size-6 text-fg" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold">{optionTitle}</span>
                  <span className="mt-0.5 block text-subdued">{body}</span>
                </span>
                <ChevronRight className="size-6 shrink-0 text-subdued transition-transform group-hover:translate-x-1 group-hover:text-fg" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (mode === "product" && !storefront) {
    return (
      <div className="max-w-md">
        <WizardFrame step={2} total={2} title={t("post.shopFirst")} onBack={() => setMode("choose")}>
          <p className="text-subdued">{t("post.shopFirstBody")}</p>
          <Link href="/onboarding" className={buttonStyles("primary", "md", "mt-8 w-full")}>
            {t("home.openShop")}
          </Link>
        </WizardFrame>
      </div>
    );
  }

  const isListing = mode === "classified";
  const showError = (bad: boolean) => (touched && bad) || undefined;

  return (
    <div className="grid grid-cols-1 gap-12 @4xl/main:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
      <form onSubmit={submit} noValidate>
        <WizardFrame
          step={2}
          total={2}
          title={isListing ? t("post.listingTitle") : t("post.addTo", { shop: storefront?.name ?? "" })}
          onBack={() => setMode("choose")}
        >
          <div className="space-y-6">
            <fieldset>
              <legend className={labelStyles}>{t("post.category")}</legend>
              <div className="flex flex-wrap gap-2">
                {isListing
                  ? categories.map((cat) => (
                      <button key={cat} type="button" aria-pressed={category === cat} onClick={() => setCategory(cat)} className={chipStyles(category === cat)}>
                        {f.category(cat)}
                      </button>
                    ))
                  : PRODUCT_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={productCategory === cat}
                        onClick={() => setProductCategory(cat)}
                        className={chipStyles(productCategory === cat)}
                      >
                        {cat}
                      </button>
                    ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="post-title" className={labelStyles}>
                {t("post.title")}
              </label>
              <input
                id="post-title"
                autoFocus
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isListing ? t("post.titlePlaceholderListing") : t("post.titlePlaceholderProduct")}
                aria-invalid={showError(title.trim().length < 3)}
                className={`${inputStyles} ${fieldHeight}`}
              />
            </div>

            <PhotoPicker photos={photos} onChange={setPhotos} onBusyChange={setUploading} />

            <div>
              <label htmlFor="post-description" className={labelStyles}>
                {t("post.description")}
              </label>
              <textarea
                id="post-description"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("post.descriptionPlaceholder")}
                aria-invalid={showError(description.trim().length < 10)}
                className={`${inputStyles} resize-y py-3`}
              />
            </div>

            <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
              <div>
                <label htmlFor="post-currency" className={labelStyles}>
                  {t("post.currency")}
                </label>
                <select
                  id="post-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className={`${inputStyles} ${fieldHeight} appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-8`}
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23b3b3b3' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
                  }}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="post-price" className={labelStyles}>
                  {t("post.price")} {isListing && <span className="font-normal text-subdued">{t("report.optional")}</span>}
                </label>
                <input
                  id="post-price"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder={isListing ? t("post.pricePlaceholder") : "0"}
                  aria-invalid={showError(!priceOk)}
                  className={`${inputStyles} ${fieldHeight} tabular`}
                />
              </div>
            </div>

            {isListing && (
              <div>
                <label htmlFor="post-city" className={labelStyles}>
                  {t("post.city")}
                </label>
                <input
                  id="post-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t("post.cityPlaceholder")}
                  autoComplete="address-level2"
                  aria-invalid={showError(city.trim().length < 2)}
                  className={`${inputStyles} ${fieldHeight}`}
                />
              </div>
            )}

            {touched && !valid && (
              <p className="text-sm text-negative">
                {t("post.stillNeeded", {
                  items: [
                    title.trim().length < 3 && t("post.needTitle"),
                    description.trim().length < 10 && t("post.needDescription"),
                    !priceOk && (isListing ? t("post.needValidPrice") : t("post.needPrice")),
                    isListing && city.trim().length < 2 && t("post.needCity"),
                  ]
                    .filter(Boolean)
                    .join(", "),
                })}
              </p>
            )}
            {error && <p className="text-sm text-negative">{error}</p>}
          </div>

          <button type="submit" disabled={submitting || uploading} className={buttonStyles("primary", "md", "mt-10 w-full")}>
            {submitting ? t("post.publishing") : isListing ? t("post.publish") : t("post.addToCatalog")}
          </button>
        </WizardFrame>
      </form>

      {/* Live preview: exactly the card buyers will see in a shelf */}
      <aside aria-label={t("post.preview")} className="hidden @4xl/main:block">
        <p className="mb-3 text-sm font-bold text-subdued">{t("post.preview")}</p>
        <div className="w-60 rounded-card bg-tint p-3">
          <Cover
            seed={title || "preview"}
            image={photos[0]}
            title={title || t("post.previewListing")}
            category={isListing ? category : productCategory}
            className="aspect-square w-full shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
            rounded="rounded-md"
          />
          <p className="mt-3 line-clamp-2 font-semibold">{title || t("post.previewTitle")}</p>
          <p className="tabular mt-1 font-semibold">{f.price(priceNumber, currency)}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-subdued">
            {me && <TrustRing score={me.trustScore} verified={me.verified} size={14} stroke={2.5} />}
            {me?.name.split(" ")[0]} · {isListing ? city || t("post.previewCity") : storefront?.city.split(",")[0]}
          </p>
        </div>
        <p className="mt-4 max-w-60 text-sm text-subdued">
          {photos.length ? t("post.coverIsFirst") : t("post.coverGenerated")}
        </p>
      </aside>
    </div>
  );
}
