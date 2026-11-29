"use client";

import { Ban, Ellipsis, ShieldAlert, UserCheck } from "lucide-react";
import type { ConversationSummary, ScamSignal } from "@/lib/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { refreshChats, refreshThread } from "@/lib/chat-store";
import { toast } from "@/lib/toast-store";
import { iconButtonStyles } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";


/** A calm caution under a message from the other person that matches a scam pattern. */
export function MessageWarning({ warnings, compact = false }: { warnings?: ScamSignal[]; compact?: boolean }) {
  const t = useT();
  if (!warnings?.length) return null;
  return (
    <div role="note" className={`mt-1 flex max-w-[78%] items-start gap-2 rounded-md bg-tint px-3 py-2 text-xs text-fg ${compact ? "max-w-[85%]" : ""}`}>
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>
        <span className="font-bold">{t("safety.careful")}</span>
        {warnings.map((w) => t(`safety.${w}` as MessageKey)).join(" ")}
      </span>
    </div>
  );
}

/** Shown instead of the reply box while a block stands. */
export function BlockedNotice({ chat }: { chat: ConversationSummary }) {
  const t = useT();
  return (
    <p className="border-t border-line p-3 text-center text-sm text-subdued">
      {chat.blockedByMe ? t("safety.youBlocked", { name: chat.withUser.name.split(" ")[0] }) : t("panel.cantReply")}
    </p>
  );
}

/** "Block" / "Unblock" for the other person in a chat. */
export function ChatMenu({ chat }: { chat: ConversationSummary }) {
  const t = useT();
  const name = chat.withUser.name.split(" ")[0];

  async function toggle() {
    try {
      await api(`/me/blocks/${encodeURIComponent(chat.withUser.id)}`, { method: chat.blockedByMe ? "DELETE" : "PUT" });
      toast(chat.blockedByMe ? t("safety.unblocked", { name }) : t("safety.blocked", { name }));
      await Promise.all([refreshChats(), refreshThread(chat.id)]);
    } catch (error) {
      toast(errorMessage(error, t("error.didntWork")));
    }
  }

  return (
    <Menu
      label={t("safety.options", { name: chat.withUser.name })}
      buttonClassName={iconButtonStyles("sm")}
      trigger={<Ellipsis className="size-5" aria-hidden />}
      items={[
        chat.blockedByMe
          ? { label: t("safety.unblock", { name }), icon: UserCheck, onSelect: () => void toggle() }
          : { label: t("safety.block", { name }), icon: Ban, danger: true, onSelect: () => void toggle() },
      ]}
    />
  );
}
