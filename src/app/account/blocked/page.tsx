import type { BlockedPerson } from "@/lib/types";
import { api } from "@/lib/api/server";
import { BlockedList } from "./blocked-list";

export const metadata = { title: "Blocked people" };

export default async function BlockedPage() {
  const blocked = await api<BlockedPerson[]>("/me/blocks");
  return (
    <>
      <p className="text-subdued">
        People you&apos;ve blocked can&apos;t message you, and you can&apos;t message them. They aren&apos;t told. Unblock someone to let chats start again.
      </p>
      <BlockedList blocked={blocked} />
    </>
  );
}
