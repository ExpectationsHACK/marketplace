import type { NotificationItem, SavedSearch } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { pagePad } from "@/components/shelf";
import { NotificationsView } from "./notifications-view";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireSession("/notifications");
  const [inbox, searches] = await Promise.all([
    api<{ items: NotificationItem[]; unread: number }>("/me/notifications?limit=50"),
    api<SavedSearch[]>("/me/saved-searches"),
  ]);
  return (
    <div className={`${pagePad} pb-6 pt-4 sm:pt-8`}>
      <h1 className="mb-6 text-2xl font-bold tracking-[-0.02em] sm:text-[2rem]">Notifications</h1>
      <NotificationsView items={inbox.items} searches={searches} />
    </div>
  );
}
