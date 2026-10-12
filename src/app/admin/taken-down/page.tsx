import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { Listing } from "@/lib/types";
import { api } from "@/lib/api/server";
import { formatPrice } from "@/lib/format";
import { Cover } from "@/components/ui/cover";
import { Decision } from "../decision";

export const metadata = { title: "Taken down" };

export default async function TakenDownPage() {
  const listings = await api<Listing[]>("/admin/listings/taken-down");

  if (listings.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-surface p-5">
        <Sparkles className="size-6 text-accent" aria-hidden />
        <p className="font-semibold">Nothing is taken down.</p>
      </div>
    );
  }

  return (
    <section aria-labelledby="down-heading">
      <h2 id="down-heading" className="text-2xl font-bold tracking-[-0.02em]">
        Taken down <span className="tabular text-subdued">{listings.length}</span>
      </h2>
      <p className="mt-1 text-sm text-subdued">Restoring puts a listing back live and gives the seller back the trust it cost.</p>
      <ul className="mt-4 space-y-3">
        {listings.map((l) => (
          <li key={l.id} className="rounded-lg bg-surface p-4">
            <div className="flex items-center gap-4">
              <Cover seed={l.id} image={l.images[0]} title={l.title} category={l.category} className="size-14 shrink-0" decorative />
              <div className="min-w-0">
                <Link href={`/listing/${l.id}`} className="block truncate font-bold hover:underline">
                  {l.title}
                </Link>
                <p className="tabular truncate text-sm text-subdued">
                  {formatPrice(l.price, l.currency)} · {l.seller.name}
                </p>
              </div>
            </div>
            <Decision id={l.id} actions={[{ label: "Restore", path: `/admin/listings/${l.id}/restore`, done: "Listing restored" }]} />
          </li>
        ))}
      </ul>
    </section>
  );
}
