import type { Listing } from "@/lib/types";
import { apiOrNull } from "@/lib/api/server";
import { categoryMeta } from "@/lib/categories";
import { OG_CONTENT_TYPE, OG_SIZE, ogPrice, shareImage } from "@/lib/og";

// The link preview when a listing is shared (WhatsApp, Facebook, X).
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "A listing on Sokoni";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = await apiOrNull<Listing>(`/listings/${encodeURIComponent(id)}`);
  if (!listing) return shareImage({ id, title: "This listing isn't available", meta: "Sokoni" });
  return shareImage({
    id: listing.id,
    title: listing.title,
    headline: ogPrice(listing.price, listing.currency),
    meta: `${listing.location.city} · ${categoryMeta[listing.category].label}`,
    photo: listing.images[0],
    seller: { name: listing.seller.name, verified: listing.seller.verified, trustScore: listing.seller.trustScore },
  });
}
