import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";

/** Spotify's "Page not found": one icon, one line, one way home. */
export async function NotFoundState({ title = "notFound.page", body = "notFound.body" }: { title?: MessageKey; body?: MessageKey }) {
  const t = await getT();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
      <SearchX className="size-16 text-subdued" strokeWidth={1.25} aria-hidden />
      <h1 className="mt-6 text-[2rem] font-black leading-tight tracking-[-0.03em] text-fg sm:text-5xl">{t(title)}</h1>
      <p className="mt-3 max-w-md text-subdued">{t(body)}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonStyles("primary", "md")}>
          {t("nav.home")}
        </Link>
        <Link href="/search" className={buttonStyles("outline", "md")}>
          {t("notFound.browse")}
        </Link>
      </div>
    </div>
  );
}
