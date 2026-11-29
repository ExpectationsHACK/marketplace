"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { chipStyles } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

const tabs: { href: string; label: MessageKey }[] = [
  { href: "/dashboard", label: "hub.overview" },
  { href: "/dashboard/storefront", label: "hub.shop" },
  { href: "/dashboard/listings", label: "hub.listings" },
  { href: "/dashboard/messages", label: "nav.messages" },
];

export function DashboardTabs() {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav aria-label={t("menu.sellerHub")} className="mt-6 flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={chipStyles(active)}>
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}
