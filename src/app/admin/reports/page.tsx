import Link from "next/link";
import { Flag, ShieldCheck } from "lucide-react";
import type { ReportedListing } from "@/lib/types";
import { api } from "@/lib/api/server";
import { formatPrice, timeAgo } from "@/lib/format";
import { Cover } from "@/components/ui/cover";
import { TrustRing } from "@/components/ui/trust-ring";
import { Decision } from "../decision";

export const metadata = { title: "Reports" };

const REASON_LABEL: Record<string, string> = {
  scam: "Looks like a scam",
  prohibited: "Prohibited item or service",
  "wrong-category": "Wrong category",
  duplicate: "Posted more than once",
  offensive: "Offensive or abusive",
  other: "Something else",
};

export default async function ReportsPage() {
  const queue = await api<ReportedListing[]>("/admin/reports?status=OPEN");

  if (queue.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-surface p-5">
        <ShieldCheck className="size-6 text-accent" aria-hidden />
        <p className="font-semibold">No open reports.</p>
      </div>
    );
  }

  return (
    <section aria-labelledby="reports-heading">
      <h2 id="reports-heading" className="text-2xl font-bold tracking-[-0.02em]">
        Reported listings <span className="tabular text-subdued">{queue.length}</span>
      </h2>
      <p className="mt-1 text-sm text-subdued">Most-reported first. Taking a listing down stops the seller relisting it and costs them trust.</p>
      <ul className="mt-4 space-y-4">
        {queue.map(({ listing, reportCount, reasons, reports }) => (
          <li key={listing.id} className="rounded-lg bg-surface p-5">
            <div className="flex flex-wrap items-start gap-4">
              <Link href={`/listing/${listing.id}`} className="shrink-0" aria-label={listing.title}>
                <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-20" decorative />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/listing/${listing.id}`} className="font-bold hover:underline">
                  {listing.title}
                </Link>
                <p className="tabular text-sm text-subdued">
                  {formatPrice(listing.price, listing.currency)} · {listing.location.city} · {listing.status.toLowerCase()}
                </p>
                <Link href={`/profile/${listing.seller.id}`} className="mt-2 inline-flex items-center gap-2 text-sm hover:underline">
                  <TrustRing score={listing.seller.trustScore} verified={listing.seller.verified} size={18} stroke={2.5} />
                  {listing.seller.name} · trust {listing.seller.trustScore}
                </Link>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-3 py-1 text-sm font-bold text-negative">
                <Flag className="size-4" aria-hidden />
                <span className="tabular">{reportCount}</span> {reportCount === 1 ? "report" : "reports"}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {reasons.map((r) => (
                <span key={r.reason} className="rounded-full bg-tint px-3 py-1 text-sm">
                  {REASON_LABEL[r.reason] ?? r.reason} <span className="tabular text-subdued">×{r.count}</span>
                </span>
              ))}
            </div>
            <ul className="mt-3 divide-y divide-line text-sm">
              {reports.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="font-semibold">{r.reporter.name}</span>
                    <span className="text-subdued"> · {REASON_LABEL[r.reason] ?? r.reason}</span>
                    {r.details && <span className="block text-subdued">“{r.details}”</span>}
                  </span>
                  <span className="text-subdued" suppressHydrationWarning>
                    {timeAgo(r.createdAt)}
                  </span>
                </li>
              ))}
            </ul>

            <Decision
              id={listing.id}
              actions={[
                { label: "Take down", path: `/admin/listings/${listing.id}/takedown`, done: "Listing taken down", primary: true },
                { label: "Dismiss reports", path: `/admin/reports/${listing.id}/dismiss`, done: "Reports dismissed" },
              ]}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
