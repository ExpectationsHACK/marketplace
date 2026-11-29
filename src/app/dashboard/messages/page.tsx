import { MessagesInbox } from "@/components/messages-inbox";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("nav.messages") };
}

export default function DashboardMessagesPage() {
  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold tracking-[-0.02em]">Messages</h2>
      <MessagesInbox />
    </div>
  );
}
