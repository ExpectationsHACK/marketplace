"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Languages } from "lucide-react";
import { api } from "@/lib/api/client";
import { rememberLocale, useLocale, useT } from "@/lib/i18n/client";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/lib/i18n/messages";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toast-store";

/**
 * Switches the interface language. Remembered on this device; signed-in people
 * also save it to their account, so their notifications arrive in it too.
 */
export function LanguagePicker({ showLabel = true }: { showLabel?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const { me } = useSession();
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);

  async function choose(next: Locale) {
    setBusy(true);
    rememberLocale(next);
    try {
      if (me) await api("/me", { method: "PATCH", body: { locale: next } });
      router.refresh();
    } catch {
      toast(t("common.tryAgain"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Languages className="size-5 text-subdued" aria-hidden />
      <label htmlFor={id} className={showLabel ? "text-sm text-subdued" : "sr-only"}>
        {t("settings.language")}
      </label>
      <select
        id={id}
        value={locale}
        disabled={busy}
        onChange={(e) => choose(e.target.value as Locale)}
        className="h-8 rounded-full bg-surface px-3 text-sm font-semibold text-fg hover:bg-surface-hi focus-visible:outline-2 focus-visible:outline-fg disabled:opacity-60"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </div>
  );
}
