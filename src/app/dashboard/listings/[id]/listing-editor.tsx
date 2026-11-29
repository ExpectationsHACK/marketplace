"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { Category, Listing } from "@/lib/types";
import { categories } from "@/lib/categories";
import { useFormat } from "@/lib/i18n/client";
import { CURRENCIES } from "@/lib/format";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { PhotoPicker } from "@/components/photo-picker";
import { buttonStyles, chipStyles, fieldHeight, inputStyles, labelStyles } from "@/components/ui/button";

const selectArrow = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23b3b3b3' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

/**
 * Edit a listing's words, price, place and photos. Only what changed is
 * sent, so a price change (and only that) reaches people's price-drop alerts.
 */
export function ListingEditor({ listing }: { listing: Listing }) {
  const f = useFormat();
  const t = f.t;
  const router = useRouter();
  const [category, setCategory] = useState<Category>(listing.category);
  const [title, setTitle] = useState(listing.title);
  const [description, setDescription] = useState(listing.description);
  const [price, setPrice] = useState(listing.price == null ? "" : String(listing.price));
  const [currency, setCurrency] = useState<string>(listing.currency);
  const [city, setCity] = useState(listing.location.city);
  const [photos, setPhotos] = useState(listing.images);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const priceNumber = price === "" ? undefined : Number(price);
  const priceOk = priceNumber === undefined || (Number.isFinite(priceNumber) && priceNumber >= 0);
  const valid = title.trim().length > 2 && description.trim().length > 9 && priceOk && city.trim().length > 1;

  const changes: Record<string, unknown> = {};
  if (category !== listing.category) changes.category = category;
  if (title.trim() !== listing.title) changes.title = title.trim();
  if (description.trim() !== listing.description) changes.description = description.trim();
  const nextPrice = priceNumber === undefined ? undefined : Math.round(priceNumber);
  // "Contact for price" arrives as null.
  if (nextPrice !== (listing.price ?? undefined)) changes.price = nextPrice ?? null;
  if (currency !== listing.currency) changes.currency = currency;
  if (city.trim() !== listing.location.city) changes.city = city.trim();
  if (photos.join("\n") !== listing.images.join("\n")) changes.images = photos;
  const dirty = Object.keys(changes).length > 0;
  const showError = (bad: boolean) => (touched && bad) || undefined;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid || !dirty || uploading) return;
    setSaving(true);
    setError(null);
    try {
      await api<Listing>(`/listings/${encodeURIComponent(listing.id)}`, { method: "PATCH", body: changes });
      toast(t("hub.listingUpdated"));
      router.push("/dashboard/listings");
      router.refresh();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, t("hub.saveFailed")));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="max-w-xl">
      <Link href="/dashboard/listings" className="inline-flex items-center gap-1.5 text-sm font-bold text-subdued hover:text-fg hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        {t("hub.yourListings")}
      </Link>
      <h2 className="mt-3 text-2xl font-bold tracking-[-0.02em]">{t("item.editListing")}</h2>
      {listing.status !== "ACTIVE" && (
        <p className="mt-2 text-sm text-subdued">{t("hub.notLive")}</p>
      )}

      <div className="mt-6 space-y-6">
        <fieldset>
          <legend className={labelStyles}>{t("post.category")}</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button key={cat} type="button" aria-pressed={category === cat} onClick={() => setCategory(cat)} className={chipStyles(category === cat)}>
                {f.category(cat)}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="edit-title" className={labelStyles}>
            {t("post.title")}
          </label>
          <input
            id="edit-title"
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={showError(title.trim().length < 3)}
            className={`${inputStyles} ${fieldHeight}`}
          />
        </div>

        <PhotoPicker photos={photos} onChange={setPhotos} onBusyChange={setUploading} />

        <div>
          <label htmlFor="edit-description" className={labelStyles}>
            {t("post.description")}
          </label>
          <textarea
            id="edit-description"
            rows={6}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={showError(description.trim().length < 10)}
            className={`${inputStyles} resize-y py-3`}
          />
        </div>

        <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
          <div>
            <label htmlFor="edit-currency" className={labelStyles}>
              {t("post.currency")}
            </label>
            <select
              id="edit-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={`${inputStyles} ${fieldHeight} appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-8`}
              style={selectArrow}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-price" className={labelStyles}>
              {t("post.price")} <span className="font-normal text-subdued">{t("report.optional")}</span>
            </label>
            <input
              id="edit-price"
              type="number"
              min={0}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={t("post.pricePlaceholder")}
              aria-invalid={showError(!priceOk)}
              className={`${inputStyles} ${fieldHeight} tabular`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="edit-city" className={labelStyles}>
            {t("post.city")}
          </label>
          <input
            id="edit-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            autoComplete="address-level2"
            aria-invalid={showError(city.trim().length < 2)}
            className={`${inputStyles} ${fieldHeight}`}
          />
        </div>

        {touched && !valid && (
          <p className="text-sm text-negative">
            {t("post.stillNeeded", {
              items: [
                title.trim().length < 3 && t("post.needTitle"),
                description.trim().length < 10 && t("post.needDescription"),
                !priceOk && t("post.needValidPrice"),
                city.trim().length < 2 && t("post.needCity"),
              ]
                .filter(Boolean)
                .join(", "),
            })}
          </p>
        )}
        {error && <p className="text-sm text-negative">{error}</p>}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <button type="submit" disabled={!dirty || saving || uploading} className={buttonStyles("primary", "md")}>
          {saving ? t("hub.saving") : t("hub.saveChanges")}
        </button>
        <Link href={`/listing/${listing.id}`} className={buttonStyles("outline", "md")}>
          {t("post.viewListing")}
        </Link>
      </div>
    </form>
  );
}
