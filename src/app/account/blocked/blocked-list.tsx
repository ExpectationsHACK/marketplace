"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserX } from "lucide-react";
import type { BlockedPerson } from "@/lib/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { useFormat } from "@/lib/i18n/client";
import { toast } from "@/lib/toast-store";
import { refreshChats } from "@/lib/chat-store";
import { Avatar } from "@/components/ui/cover";
import { buttonStyles } from "@/components/ui/button";

export function BlockedList({ blocked }: { blocked: BlockedPerson[] }) {
  const f = useFormat();
  const t = f.t;
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function unblock(person: BlockedPerson["user"]) {
    setBusy(person.id);
    try {
      await api(`/me/blocks/${encodeURIComponent(person.id)}`, { method: "DELETE" });
      toast(t("acct.unblocked", { name: person.name }));
      // Chats with them can be replied to again.
      void refreshChats();
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, t("acct.unblockFailed")));
    } finally {
      setBusy(null);
    }
  }

  if (blocked.length === 0) {
    return (
      <div className="mt-6 flex flex-col items-center rounded-lg bg-surface px-6 py-12 text-center">
        <UserX className="size-10 text-subdued" strokeWidth={1.5} aria-hidden />
        <p className="mt-3 font-bold">{t("acct.noneBlocked")}</p>
        <p className="mt-1 max-w-sm text-sm text-subdued">{t("acct.noneBlockedBody")}</p>
      </div>
    );
  }

  return (
    <ul className="mt-6 divide-y divide-line overflow-hidden rounded-lg bg-surface">
      {blocked.map(({ user, at }) => (
        <li key={user.id} className="flex flex-wrap items-center gap-4 p-4">
          <Avatar seed={user.id} name={user.name} image={user.avatarUrl} size={40} />
          <div className="min-w-0 flex-1">
            <Link href={`/profile/${user.id}`} className="block truncate font-semibold text-fg hover:underline">
              {user.name}
            </Link>
            <p className="text-sm text-subdued" suppressHydrationWarning>
              {t("acct.blockedAgo", { ago: f.ago(at) })}
            </p>
          </div>
          <button type="button" disabled={busy !== null} onClick={() => unblock(user)} className={buttonStyles("outline", "sm")}>
            {busy === user.id ? t("acct.unblocking") : t("acct.unblock")}
          </button>
        </li>
      ))}
    </ul>
  );
}
