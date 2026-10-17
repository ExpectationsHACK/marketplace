import { cache } from "react";
import { notFound } from "next/navigation";
import type { Product, ProductDetail, Profile } from "@/lib/types";
import { apiOrNull } from "@/lib/api/server";
import { ProductView } from "@/components/product-view";

// Shared by the page and its metadata, so the product is fetched once per request.
const getProduct = cache((id: string) => apiOrNull<ProductDetail>(`/products/${encodeURIComponent(id)}`));

export async function generateMetadata({ params }: PageProps<"/product/[id]">) {
  const product = await getProduct((await params).id);
  if (!product) return { title: "Product" };
  return { title: `${product.title} · ${product.storefront.name}`, description: product.description };
}

export default async function ProductPage({ params }: PageProps<"/product/[id]">) {
  const product = await getProduct((await params).id);
  if (!product) notFound();

  const { storefront } = product;
  const [catalog, owner] = await Promise.all([
    apiOrNull<Product[]>(`/storefronts/${encodeURIComponent(storefront.slug)}/products`),
    apiOrNull<Profile>(`/users/${encodeURIComponent(storefront.ownerId)}`),
  ]);
  const more = (catalog ?? []).filter((p) => p.id !== product.id && p.inStock).slice(0, 10);

  return <ProductView product={product} owner={owner} more={more} />;
}
