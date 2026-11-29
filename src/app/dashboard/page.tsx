import type { Dashboard, Listing } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { DashboardOverview } from "./dashboard-overview";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("menu.sellerHub") };
}

export default async function DashboardOverviewPage() {
  // Signed-out visitors go to sign in before any personal request can fail.
  const { me } = await requireSession("/dashboard");
  const [dashboard, listings] = await Promise.all([api<Dashboard>("/me/dashboard"), api<Listing[]>("/me/listings")]);
  return <DashboardOverview me={me} dashboard={dashboard} listings={listings} />;
}
