import { notFound } from "next/navigation";
import type { Listing } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { ListingEditor } from "./listing-editor";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("item.editListing") };
}

export default async function EditListingPage({ params }: PageProps<"/dashboard/listings/[id]">) {
  const { id } = await params;
  await requireSession(`/dashboard/listings/${id}`);
  // Only your own: /me/listings has every status (sold and expired too), and nobody else's.
  const listing = (await api<Listing[]>("/me/listings")).find((l) => l.id === id);
  if (!listing || listing.status === "REMOVED") notFound();
  return <ListingEditor listing={listing} />;
}
