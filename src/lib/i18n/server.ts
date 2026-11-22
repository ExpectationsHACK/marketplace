import "server-only";
import { cookies, headers } from "next/headers";
import { fromAcceptLanguage, isLocale, LOCALE_COOKIE, translate, type Locale, type MessageKey } from "./messages";
import { formatters } from "./format";

/**
 * The visitor's language: their account setting when signed in (pass it in), then their
 * choice on this device (a cookie), then their browser's languages, then English.
 */
export async function getLocale(accountLocale?: string | null): Promise<Locale> {
  if (isLocale(accountLocale)) return accountLocale;
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const saved = jar.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  return fromAcceptLanguage(head.get("accept-language"));
}

/** `t` for Server Components. */
export async function getT(accountLocale?: string | null) {
  const locale = await getLocale(accountLocale);
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars);
}

/** `t` plus prices, times, categories and trust labels, for Server Components. */
export async function getFormat(accountLocale?: string | null) {
  return formatters(await getLocale(accountLocale));
}
