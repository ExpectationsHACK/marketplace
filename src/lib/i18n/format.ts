import type { Category, Listing } from "@/lib/types";
import { INTL_TAG, translate, type Locale, type MessageKey } from "./messages";

// Prices, times, categories and trust in the reader's language. Client
// Components get these from useFormat(), Server Components from getFormat().
// (lib/format.ts keeps the English versions for places with no reader, such
// as link-preview images.)

const SYMBOLS: Record<string, string> = { NGN: "₦", KES: "KSh", GHS: "GH₵", UGX: "USh" };

export function formatters(locale: Locale) {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const rtf = new Intl.RelativeTimeFormat(INTL_TAG[locale], { numeric: "auto" });
  return {
    t,
    price(amount: number | undefined, currency: string): string {
      if (amount === undefined) return t("price.contact");
      return `${SYMBOLS[currency] ?? `${currency} `}${amount.toLocaleString(INTL_TAG[locale])}`;
    },
    /** "today", "3 days ago", "2 months ago", in the reader's language. */
    ago(iso: string, now = Date.now()): string {
      const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
      if (days <= 0) return rtf.format(0, "day");
      if (days < 30) return rtf.format(-days, "day");
      return rtf.format(-Math.floor(days / 30), "month");
    },
    category(category: Category): string {
      return t(`cat.${category}` as MessageKey);
    },
    blurb(category: Category): string {
      return t(`cat.${category}.blurb` as MessageKey);
    },
    status(status: Listing["status"]): string {
      return t(`status.${status}` as MessageKey);
    },
    trust(score: number): { label: string; tone: "high" | "mid" | "low" } {
      const tone = score >= 85 ? "high" : score >= 60 ? "mid" : "low";
      return { label: t(`trust.${tone}` as MessageKey), tone };
    },
    number(n: number): string {
      return n.toLocaleString(INTL_TAG[locale]);
    },
    date(iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
      return new Intl.DateTimeFormat(INTL_TAG[locale], options).format(new Date(iso));
    },
  };
}

export type Formatters = ReturnType<typeof formatters>;
