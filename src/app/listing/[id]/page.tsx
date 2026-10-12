import { cache } from "react";
import { notFound } from "next/navigation";
import type { Listing, Profile, RelatedListings, Storefront } from "@/lib/types";
import { api, apiOrNull } from "@/lib/api/server";
import { ListingView } from "@/components/listing-view";

// Shared by the page and its metadata, so the listing is fetched once per request.
const getListing = cache((id: string) => apiOrNull<Listing>(`/listings/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: PageProps<"/listing/[id]">) {
  const listing = await getListing((await params).id);
  if (!listing) return { title: "Listing" };
  return { title: listing.title, description: listing.description };
}

export default async function ListingDetailPage({ params }: PageProps<"/listing/[id]">) {
  const { id } = await params;
  const listing = await getListing(id);
  if (!listing) notFound();

  const seller = encodeURIComponent(listing.sellerId);
  const [profile, storefront, related] = await Promise.all([
    apiOrNull<Profile>(`/users/${seller}`),
    apiOrNull<Storefront>(`/users/${seller}/storefront`),
    api<RelatedListings>(`/listings/${encodeURIComponent(id)}/related`),
  ]);

  return (
    <ListingView
      listing={listing}
      seller={profile}
      storefront={storefront}
      moreFromSeller={related.moreFromSeller}
      related={related.sameCategory}
    />
  );
}
