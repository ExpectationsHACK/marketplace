import type { NotificationItem, SavedSearch } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { pagePad } from "@/components/shelf";
import { NotificationsView } from "./notifications-view";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("notif.title") };
}

export default async function NotificationsPage() {
  const { me } = await requireSession("/notifications");
  const t = await getT(me.locale);
  const [inbox, searches] = await Promise.all([
    api<{ items: NotificationItem[]; unread: number }>("/me/notifications?limit=50"),
    api<SavedSearch[]>("/me/saved-searches"),
  ]);
  return (
    <div className={`${pagePad} pb-6 pt-4 sm:pt-8`}>
      <h1 className="mb-6 text-2xl font-bold tracking-[-0.02em] sm:text-[2rem]">{t("notif.title")}</h1>
      <NotificationsView items={inbox.items} searches={searches} />
    </div>
  );
}
