import type { Listing } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { ListingsView } from "./listings-view";

export const metadata = { title: "Your listings" };

export default async function DashboardListingsPage() {
  await requireSession("/dashboard/listings");
  return <ListingsView listings={await api<Listing[]>("/me/listings")} />;
}
