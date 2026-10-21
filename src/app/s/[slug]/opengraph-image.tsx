import type { Storefront } from "@/lib/types";
import { apiOrNull } from "@/lib/api/server";
import { OG_CONTENT_TYPE, OG_SIZE, shareImage } from "@/lib/og";

// The link preview when a shop is shared: its logo, name and what it sells.
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "A shop on Sokoni";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await apiOrNull<Storefront>(`/storefronts/${encodeURIComponent(slug)}`);
  if (!shop) return shareImage({ id: slug, title: "This shop isn't available", meta: "Sokoni" });
  return shareImage({
    id: shop.id,
    title: shop.name,
    meta: [shop.isVerified ? "Verified shop" : null, shop.category, shop.city].filter(Boolean).join(" · "),
    photo: shop.logoUrl,
    square: true,
  });
}
