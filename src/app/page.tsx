import type { CategoryInfo, Listing, Page, Storefront } from "@/lib/types";
import { api } from "@/lib/api/server";
import { HomeFeed } from "./home-feed";

export default async function HomePage() {
  // The newest live listings feed every listing shelf; the feed sorts and slices them.
  const [listings, shops, categories] = await Promise.all([
    api<Page<Listing>>("/listings?limit=50"),
    api<Page<Storefront>>("/storefronts?limit=20"),
    api<CategoryInfo[]>("/categories"),
  ]);
  return <HomeFeed listings={listings.items} shops={shops.items} categories={categories} />;
}
