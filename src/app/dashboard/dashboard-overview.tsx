import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, MessageCircle, PackageX, RotateCcw, Sparkles } from "lucide-react";
import type { Dashboard, DashboardTask, Listing, MeUser } from "@/lib/types";
import { TrustRing } from "@/components/ui/trust-ring";
import { buttonStyles } from "@/components/ui/button";
import { ListingCard } from "@/components/listing-card";
import { Shelf } from "@/components/shelf";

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
function present(task: DashboardTask): Task {
  switch (task.type) {
    case "REPLY_NEEDED":
      return {
        key: `reply-${task.conversationId}`,
        icon: MessageCircle,
        tone: "subdued",
        title: <>{task.withUser.name} is waiting for a reply</>,
        body: `“${task.lastMessage.body}”`,
        action: { href: `/messages?with=${task.withUser.id}${task.listingId ? `&listing=${task.listingId}` : ""}`, label: "Reply" },
      };
    case "OUT_OF_STOCK":
      return {
        key: `stock-${task.productId}`,
        icon: PackageX,
        tone: "warning",
        title: <>{task.title} is out of stock</>,
        body: "Buyers can still ask about a restock on WhatsApp.",
        action: { href: "/dashboard/storefront", label: "Update stock" },
      };
    case "LISTING_EXPIRED":
      return {
        key: `renew-${task.listingId}`,
        icon: RotateCcw,
        tone: "warning",
        title: <>{task.title} has expired</>,
        body: "Renew it to put it back at the top of Just listed.",
        action: { href: "/dashboard/listings", label: "Renew" },
      };
    case "GET_VERIFIED":
      return {
        key: "verify",
        icon: BadgeCheck,
        tone: "accent",
        title: <>Get verified</>,
        body: "Verified sellers get a blue badge and rank higher in search.",
        action: { href: "/verify", label: "Start" },
      };
  }
}

export function DashboardOverview({ me, dashboard, listings }: { me: MeUser; dashboard: Dashboard; listings: Listing[] }) {
  const tasks = dashboard.tasks.map(present);
  const { stats } = dashboard;

  const statTiles = [
    { label: "Shop followers", value: stats.followers === null ? "—" : stats.followers.toLocaleString("en-US") },
    { label: "Live listings", value: String(stats.liveListings) },
    { label: "Open chats", value: String(stats.openChats) },
    { label: "Response rate", value: stats.responseRate === null ? "—" : `${stats.responseRate}%` },
  ];

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 gap-8 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="attention">
          <h2 id="attention" className="text-2xl font-bold tracking-[-0.02em]">
            Needs your attention
          </h2>
          {tasks.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-surface p-5">
              <Sparkles className="size-6 text-accent" aria-hidden />
              <p className="font-semibold">You&apos;re all caught up.</p>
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

        <aside aria-label="Your trust" className="h-fit rounded-lg bg-surface p-5">
          <h2 className="font-bold">Your trust</h2>
          <div className="mt-4">
            <TrustRing score={me.trustScore} verified={me.verified} size={64} showLabel />
          </div>
          <p className="mt-4 text-sm text-subdued">
            Buyers see this ring on every listing. Verification, good reviews and quick replies raise it.
          </p>
          <Link href={`/profile/${me.id}`} className={buttonStyles("outline", "sm", "mt-4")}>
            View public profile
          </Link>
        </aside>
      </div>

      <section aria-label="At a glance">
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
        <Shelf title="Your listings" href="/dashboard/listings">
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </Shelf>
      )}
    </div>
  );
}
