"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, MessageCircle, PackageX, RotateCcw, Sparkles } from "lucide-react";
import type { Dashboard, DashboardTask, Listing, MeUser } from "@/lib/types";
import { TrustRing } from "@/components/ui/trust-ring";
import { buttonStyles } from "@/components/ui/button";
import { ListingCard } from "@/components/listing-card";
import { Shelf } from "@/components/shelf";
import { useFormat } from "@/lib/i18n/client";

type T = ReturnType<typeof useFormat>["t"];

interface Task {
  key: string;
  icon: typeof PackageX;
  tone: "accent" | "warning" | "negative" | "subdued";
  title: ReactNode;
  body: string;
  action: { href: string; label: string };
}

const toneClass = {
  accent: "text-accent",
  warning: "text-warning",
  negative: "text-negative",
  subdued: "text-subdued",
};

/** The API's to-do list (most urgent first), in the hub's words. */
function present(task: DashboardTask, t: T): Task {
  switch (task.type) {
    case "REPLY_NEEDED":
      return {
        key: `reply-${task.conversationId}`,
        icon: MessageCircle,
        tone: "subdued",
        title: t("hub.replyTitle", { name: task.withUser.name }),
        body: `“${task.lastMessage.body}”`,
        action: { href: `/messages?with=${task.withUser.id}${task.listingId ? `&listing=${task.listingId}` : ""}`, label: t("hub.reply") },
      };
    case "OUT_OF_STOCK":
      return {
        key: `stock-${task.productId}`,
        icon: PackageX,
        tone: "warning",
        title: t("hub.outOfStockTitle", { title: task.title }),
        body: t("hub.outOfStockBody"),
        action: { href: "/dashboard/storefront", label: t("hub.updateStock") },
      };
    case "LISTING_EXPIRED":
      return {
        key: `renew-${task.listingId}`,
        icon: RotateCcw,
        tone: "warning",
        title: t("hub.expiredTitle", { title: task.title }),
        body: t("hub.expiredBody"),
        action: { href: "/dashboard/listings", label: t("hub.renew") },
      };
    case "GET_VERIFIED":
      return {
        key: "verify",
        icon: BadgeCheck,
        tone: "accent",
        title: t("menu.getVerified"),
        body: t("hub.verifyBody"),
        action: { href: "/verify", label: t("hub.start") },
      };
  }
}

export function DashboardOverview({ me, dashboard, listings }: { me: MeUser; dashboard: Dashboard; listings: Listing[] }) {
  const f = useFormat();
  const t = f.t;
  const tasks = dashboard.tasks.map((task) => present(task, t));
  const { stats } = dashboard;

  const statTiles = [
    { label: t("hub.followers"), value: stats.followers === null ? "—" : f.number(stats.followers) },
    { label: t("hub.liveListings"), value: f.number(stats.liveListings) },
    { label: t("hub.openChats"), value: f.number(stats.openChats) },
    { label: t("hub.responseRate"), value: stats.responseRate === null ? "—" : `${stats.responseRate}%` },
  ];

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="attention">
          <h2 id="attention" className="text-2xl font-bold tracking-[-0.02em]">
            {t("hub.attention")}
          </h2>
          {tasks.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-surface p-5">
              <Sparkles className="size-6 text-accent" aria-hidden />
              <p className="font-semibold">{t("hub.caughtUp")}</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg bg-surface">
              {tasks.map(({ key, icon: Icon, tone, title, body, action }) => (
                <li key={key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                  <Icon className={`size-6 shrink-0 ${toneClass[tone]}`} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{title}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-subdued">{body}</p>
                  </div>
                  <Link href={action.href} className={buttonStyles("outline", "sm", "self-start sm:self-center")}>
                    {action.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside aria-label={t("hub.yourTrust")} className="h-fit rounded-lg bg-surface p-5">
          <h2 className="font-bold">{t("hub.yourTrust")}</h2>
          <div className="mt-4">
            <TrustRing score={me.trustScore} verified={me.verified} size={64} showLabel />
          </div>
          <p className="mt-4 text-sm text-subdued">
            {t("hub.trustBody")}
          </p>
          <Link href={`/profile/${me.id}`} className={buttonStyles("outline", "sm", "mt-4")}>
            {t("hub.viewPublicProfile")}
          </Link>
        </aside>
      </div>

      <section aria-label={t("hub.atAGlance")}>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line @3xl/main:grid-cols-4">
          {statTiles.map((s) => (
            <div key={s.label} className="bg-surface p-5">
              <dt className="text-sm text-subdued">{s.label}</dt>
              <dd className="tabular mt-1 text-[2rem] font-bold leading-none tracking-[-0.03em]">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {listings.length > 0 && (
        <Shelf title={t("hub.yourListings")} href="/dashboard/listings">
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </Shelf>
      )}
    </div>
  );
}
