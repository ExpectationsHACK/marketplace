import type { Listing } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { ListingsView } from "./listings-view";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("hub.yourListings") };
}

export default async function DashboardListingsPage() {
  await requireSession("/dashboard/listings");
  return <ListingsView listings={await api<Listing[]>("/me/listings")} />;
}
