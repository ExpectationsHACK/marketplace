import { requireSession } from "@/lib/api/server";
import { getT } from "@/lib/i18n/server";
import { SettingsView } from "./settings-view";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("account.settings") };
}

export default async function SettingsPage() {
  const { me } = await requireSession("/account/settings");
  return <SettingsView isStaff={me.role !== "USER"} />;
}
