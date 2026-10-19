import { cache } from "react";
import { notFound } from "next/navigation";
import type { Listing, Product, Profile, Storefront } from "@/lib/types";
import { api, apiOrNull } from "@/lib/api/server";
import { StorefrontView } from "@/components/storefront-view";

const getShop = cache((slug: string) => apiOrNull<Storefront>(`/storefronts/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/s/[slug]">) {
  const shop = await getShop((await params).slug);
  if (!shop) return { title: "Shop" };
  return { title: shop.name, description: shop.bio };
}

export default async function StorefrontPage({ params }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  // The catalog needs only the slug, so it loads alongside the shop instead of after it.
  const catalogPromise = apiOrNull<Product[]>(`/storefronts/${encodeURIComponent(slug)}/products`);
  // If the shop fails first, this one's failure must not go unhandled (awaiting it below still throws).
  catalogPromise.catch(() => {});
  const shop = await getShop(slug);
  if (!shop) notFound();

  const owner = encodeURIComponent(shop.ownerId);
  const [profile, catalogOrNull, listings] = await Promise.all([
    apiOrNull<Profile>(`/users/${owner}`),
    catalogPromise,
    api<Listing[]>(`/users/${owner}/listings`),
  ]);
  const catalog = catalogOrNull ?? [];

  return <StorefrontView storefront={shop} owner={profile} catalog={catalog} oneOffListings={listings} />;
}
