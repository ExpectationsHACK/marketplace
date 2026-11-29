import Link from "next/link";
import { LanguagePicker } from "@/components/language-picker";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";

const columns: { title: MessageKey; links: { href: string; label: MessageKey }[] }[] = [
  {
    title: "footer.marketplace",
    links: [
      { href: "/listings/FOR_SALE", label: "cat.FOR_SALE" },
      { href: "/listings/HOUSING", label: "cat.HOUSING" },
      { href: "/listings/JOBS", label: "cat.JOBS" },
      { href: "/listings/SERVICES", label: "cat.SERVICES" },
      { href: "/search", label: "footer.browseAll" },
    ],
  },
  {
    title: "footer.sell",
    links: [
      { href: "/post", label: "footer.postListing" },
      { href: "/onboarding", label: "menu.openShop" },
      { href: "/dashboard", label: "menu.sellerHub" },
    ],
  },
  {
    title: "footer.trust",
    links: [{ href: "/verify", label: "menu.getVerified" }],
  },
];

/** Spotify keeps its footer inside the main pane, below the content. */
export async function SiteFooter() {
  const t = await getT();
  return (
    <footer className="px-4 pb-10 pt-12 sm:px-6 @4xl/main:px-8">
      <div className="h-px bg-line" aria-hidden />
      <div className="grid grid-cols-2 gap-x-6 gap-y-10 pt-10 @3xl/main:grid-cols-4">
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="font-bold text-fg">{t(col.title)}</h2>
            <ul className="mt-2 space-y-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-subdued transition-colors hover:text-fg hover:underline">
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="col-span-2 @3xl/main:col-span-1">
          <h2 className="font-bold text-fg">{t("footer.how")}</h2>
          <p className="mt-2 max-w-[34ch] text-subdued">
            {t("footer.howBody")}
          </p>
        </div>
      </div>
      <div className="mt-12 h-px bg-line" aria-hidden />
      <div className="mt-8 flex flex-col gap-2 text-sm text-subdued sm:flex-row sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p>© 2026 Sokoni</p>
          <LanguagePicker showLabel={false} />
        </div>
        <p>{t("footer.demo")}</p>
      </div>
    </footer>
  );
}
