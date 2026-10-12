"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { chipStyles } from "@/components/ui/button";
import { useSession } from "@/lib/session";

const tabs = [
  { href: "/admin", label: "Verifications" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/taken-down", label: "Taken down" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/sms", label: "SMS", adminOnly: true },
];

export function AdminTabs() {
  const pathname = usePathname();
  const { me } = useSession();
  return (
    <nav aria-label="Moderation" className="mt-6 flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {tabs.filter((tab) => !tab.adminOnly || me?.role === "ADMIN").map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={chipStyles(active)}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
