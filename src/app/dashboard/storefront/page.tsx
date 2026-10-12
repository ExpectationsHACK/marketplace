import type { Product, ShopStats } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { StorefrontEditor } from "./storefront-editor";

export const metadata = { title: "Your storefront" };

export default async function DashboardStorefrontPage() {
  const { myShop } = await requireSession("/dashboard/storefront");
  const [catalog, stats] = myShop
    ? await Promise.all([
        api<Product[]>(`/storefronts/${encodeURIComponent(myShop.slug)}/products`),
        api<ShopStats>(`/storefronts/${encodeURIComponent(myShop.id)}/stats`),
      ])
    : [[], null];
  return <StorefrontEditor storefront={myShop} catalog={catalog} stats={stats} />;
}
