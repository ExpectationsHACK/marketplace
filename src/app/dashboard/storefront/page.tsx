import type { Product } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { StorefrontEditor } from "./storefront-editor";

export const metadata = { title: "Your storefront" };

export default async function DashboardStorefrontPage() {
  const { myShop } = await requireSession("/dashboard/storefront");
  const catalog = myShop ? await api<Product[]>(`/storefronts/${encodeURIComponent(myShop.slug)}/products`) : [];
  return <StorefrontEditor storefront={myShop} catalog={catalog} />;
}
