"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Link2 } from "lucide-react";
import type { Storefront } from "@/lib/types";
import { seedColor } from "@/lib/placeholder";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { ShopArt } from "@/components/ui/cover";
import { buttonStyles, chipStyles, fieldHeight, inputStyles, labelStyles } from "@/components/ui/button";
import { WizardDone, WizardFrame } from "@/components/wizard-frame";
import { WhatsAppGlyph } from "@/components/whatsapp-button";
import { copyText } from "@/components/library-actions";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

const STEP_TITLES: MessageKey[] = ["onboard.step1", "onboard.step2", "onboard.step3"];

function digits(value: string) {
  return value.replace(/\D/g, "");
}

/** Preview of the link the server will assign (it adds -2, -3… if the name is taken). */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export function OnboardingWizard({ existingShop, categories }: { existingShop: Storefront | null; categories: string[] }) {
  const t = useT();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string | null>(categories[0]);
  const [customCategory, setCustomCategory] = useState("");
  // null = "Something else", typed in.
  const category = picked ?? customCategory.trim();
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [bio, setBio] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Storefront | null>(null);
  const [error, setError] = useState<string | null>(null);

  const slug = slugify(name) || "your-shop";
  const phoneOk = digits(whatsapp).length >= 9;
  const stepValid = [name.trim().length > 1 && city.trim().length > 1 && category.length > 1, phoneOk, true][step];

  async function next(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!stepValid) return;
    setTouched(false);
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const storefront = await api<Storefront>("/storefronts", {
        method: "POST",
        body: {
          name: name.trim(),
          ...(bio.trim() ? { bio: bio.trim() } : {}),
          whatsappNumber: whatsapp.trim(),
          category,
          city: city.trim(),
        },
      });
      setCreated(storefront);
      // The shell (account menu, sidebar, Post) learns about the new shop.
      router.refresh();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, t("onboard.failed")));
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    const url = `sokoni.africa/s/${created.slug}`;
    return (
      <div className="mx-auto max-w-md">
        <WizardDone title={t("onboard.live", { name: created.name })}>
          <button
            type="button"
            onClick={() => copyText(`https://${url}`)}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-tint px-4 py-2 text-sm text-fg hover:bg-tint-hi"
          >
            <Link2 className="size-4" aria-hidden />
            {url}
            <span className="sr-only">— {t("shop.copyLinkSr")}</span>
          </button>
          <p className="mt-4 text-subdued">
            {t("onboard.liveBody")}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/post?mode=product" className={buttonStyles("primary", "md")}>
              {t("onboard.firstProduct")}
            </Link>
            <Link href={`/s/${created.slug}`} className={buttonStyles("outline", "md")}>
              {t("post.viewShop")}
            </Link>
          </div>
        </WizardDone>
      </div>
    );
  }

  // One shop per person. (Checked after `created`: the refresh that follows
  // opening a shop must still show the success screen above.)
  if (existingShop) {
    return (
      <div className="max-w-xl rounded-lg bg-surface p-6">
        <h2 className="text-xl font-bold">{t("onboard.already", { name: existingShop.name })}</h2>
        <p className="mt-2 text-subdued">{t("onboard.alreadyBody")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/dashboard/storefront" className={buttonStyles("primary", "md")}>
            {t("onboard.manage")}
          </Link>
          <Link href={`/s/${existingShop.slug}`} className={buttonStyles("outline", "md")}>
            {t("post.viewShop")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-12 @4xl/main:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <form onSubmit={next} noValidate>
        <WizardFrame step={step + 1} total={3} title={t(STEP_TITLES[step])} onBack={step > 0 ? () => setStep(step - 1) : undefined}>
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <label htmlFor="shop-name" className={labelStyles}>
                  {t("onboard.name")}
                </label>
                <input
                  id="shop-name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("onboard.namePlaceholder")}
                  aria-invalid={(touched && name.trim().length < 2) || undefined}
                  aria-describedby="shop-name-hint"
                  className={`${inputStyles} ${fieldHeight}`}
                />
                <p id="shop-name-hint" className="mt-2 text-sm text-subdued">
                  {t("onboard.link")} sokoni.africa/s/<span className="text-fg">{slug}</span>
                </p>
              </div>
              <fieldset>
                <legend className={labelStyles}>{t("onboard.whatSell")}</legend>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <button key={c} type="button" aria-pressed={picked === c} onClick={() => setPicked(c)} className={chipStyles(picked === c)}>
                      {c}
                    </button>
                  ))}
                  <button type="button" aria-pressed={picked === null} onClick={() => setPicked(null)} className={chipStyles(picked === null)}>
                    {t("onboard.somethingElse")}
                  </button>
                </div>
                {picked === null && (
                  <div className="mt-3">
                    <label htmlFor="shop-category" className="sr-only">
                      {t("onboard.whatSell")}
                    </label>
                    <input
                      id="shop-category"
                      autoFocus
                      value={customCategory}
                      maxLength={60}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder={t("onboard.whatSellPlaceholder")}
                      aria-invalid={(touched && customCategory.trim().length < 2) || undefined}
                      className={`${inputStyles} ${fieldHeight}`}
                    />
                  </div>
                )}
              </fieldset>
              <div>
                <label htmlFor="shop-city" className={labelStyles}>
                  {t("post.city")}
                </label>
                <input
                  id="shop-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t("onboard.cityPlaceholder")}
                  autoComplete="address-level2"
                  aria-invalid={(touched && city.trim().length < 2) || undefined}
                  className={`${inputStyles} ${fieldHeight}`}
                />
              </div>
              {touched && !stepValid && <p className="text-sm text-negative">{t("onboard.needNameCity")}</p>}
            </div>
          )}

          {step === 1 && (
            <div>
              <label htmlFor="shop-whatsapp" className={labelStyles}>
                {t("onboard.whatsapp")}
              </label>
              <input
                id="shop-whatsapp"
                autoFocus
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+234 800 000 0000"
                aria-invalid={(touched && !phoneOk) || undefined}
                aria-describedby="whatsapp-hint"
                className={`${inputStyles} ${fieldHeight}`}
              />
              <p id="whatsapp-hint" className={`mt-2 text-sm ${touched && !phoneOk ? "text-negative" : "text-subdued"}`}>
                {touched && !phoneOk
                  ? t("onboard.whatsappInvalid")
                  : t("onboard.whatsappHint")}
              </p>
            </div>
          )}

          {step === 2 && (
            <div>
              <label htmlFor="shop-bio" className={labelStyles}>
                {t("onboard.bio")} <span className="font-normal text-subdued">{t("report.optional")}</span>
              </label>
              <textarea
                id="shop-bio"
                autoFocus
                rows={5}
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t("onboard.bioPlaceholder")}
                className={`${inputStyles} resize-y py-3`}
              />
              <p className="tabular mt-1.5 text-right text-xs text-subdued">{bio.length}/280</p>
              {error && <p className="mt-2 text-sm text-negative">{error}</p>}
            </div>
          )}

          <button type="submit" disabled={submitting} className={buttonStyles("primary", "md", "mt-10 w-full")}>
            {submitting ? t("onboard.opening") : step === 2 ? t("onboard.open") : t("action.next")}
          </button>
        </WizardFrame>
      </form>

      {/* Live preview: the shop header buyers will see */}
      <aside aria-label={t("post.preview")} className="hidden @4xl/main:block">
        <p className="mb-3 text-sm font-bold text-subdued">{t("post.preview")}</p>
        <div className="overflow-hidden rounded-lg bg-canvas shadow-[0_8px_24px_rgb(0_0_0/0.5)] ring-1 ring-line">
          <div className="relative h-40 transition-colors duration-500" style={{ backgroundColor: seedColor(slug) }}>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/50" />
            <div className="absolute bottom-4 left-5 right-5 flex items-end gap-4">
              <div className="size-20 shrink-0">
                <ShopArt seed={slug} name={name || t("onboard.previewShop")} className="shadow-[0_4px_24px_rgb(0_0_0/0.5)]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t("shop.label")}</p>
                <p className="truncate text-3xl font-black tracking-[-0.03em]">{name || t("onboard.previewName")}</p>
              </div>
            </div>
          </div>
          <div className="p-5">
            <p className="text-sm text-subdued">
              {category || t("onboard.previewSell")}
              {city && ` · ${city}`}
            </p>
            <p className="mt-3 line-clamp-3 text-sm text-subdued">{bio || t("onboard.previewBio")}</p>
            <span className={buttonStyles("white", "sm", "pointer-events-none mt-5")} aria-hidden>
              <WhatsAppGlyph className="size-4" />
              {t("product.order")}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
