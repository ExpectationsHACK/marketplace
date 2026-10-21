import type { ProductDetail } from "@/lib/types";
import { apiOrNull } from "@/lib/api/server";
import { OG_CONTENT_TYPE, OG_SIZE, ogPrice, shareImage } from "@/lib/og";

// The link preview when a shop product is shared.
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "A product from a shop on Sokoni";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await apiOrNull<ProductDetail>(`/products/${encodeURIComponent(id)}`);
  if (!product) return shareImage({ id, title: "This product isn't available", meta: "Sokoni" });
  return shareImage({
    id: product.id,
    title: product.title,
    headline: ogPrice(product.price, product.currency),
    meta: `${product.storefront.city}${product.inStock ? "" : " · Out of stock"}`,
    photo: product.images[0],
    seller: { name: product.storefront.name, verified: product.storefront.isVerified, shop: true },
  });
}
