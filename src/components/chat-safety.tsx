"use client";

import { Ban, Ellipsis, ShieldAlert, UserCheck } from "lucide-react";
import type { ConversationSummary, ScamSignal } from "@/lib/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { refreshChats, refreshThread } from "@/lib/chat-store";
import { toast } from "@/lib/toast-store";
import { iconButtonStyles } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";

const CAUTION: Record<ScamSignal, string> = {
  UPFRONT_PAYMENT: "Asks for money before you've seen the item. Pay only once you've checked it in person.",
  CODE_REQUEST: "Asks for a code or PIN. Never share codes, PINs or your BVN — Sokoni will never ask for them.",
  OFF_PLATFORM_PAYMENT: "Asks for gift cards, crypto or a money-transfer service. These payments can't be traced or reversed.",
  LINK: "Contains a link. Don't enter codes, passwords or card details on a page someone sends you.",
};

/** A calm caution under a message from the other person that matches a scam pattern. */
export function MessageWarning({ warnings, compact = false }: { warnings?: ScamSignal[]; compact?: boolean }) {
  if (!warnings?.length) return null;
  return (
    <div role="note" className={`mt-1 flex max-w-[78%] items-start gap-2 rounded-md bg-tint px-3 py-2 text-xs text-fg ${compact ? "max-w-[85%]" : ""}`}>
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>
        <span className="font-bold">Careful: </span>
        {warnings.map((w) => CAUTION[w]).join(" ")}
      </span>
    </div>
  );
}

/** Shown instead of the reply box while a block stands. */
export function BlockedNotice({ chat }: { chat: ConversationSummary }) {
  return (
    <p className="border-t border-line p-3 text-center text-sm text-subdued">
      {chat.blockedByMe ? `You blocked ${chat.withUser.name.split(" ")[0]}. Unblock them to send messages.` : "You can't reply to this conversation."}
    </p>
  );
}

/** "Block" / "Unblock" for the other person in a chat. */
export function ChatMenu({ chat }: { chat: ConversationSummary }) {
  const name = chat.withUser.name.split(" ")[0];

  async function toggle() {
    try {
      await api(`/me/blocks/${encodeURIComponent(chat.withUser.id)}`, { method: chat.blockedByMe ? "DELETE" : "PUT" });
      toast(chat.blockedByMe ? `Unblocked ${name}` : `Blocked ${name}. Neither of you can message the other.`);
      await Promise.all([refreshChats(), refreshThread(chat.id)]);
    } catch (error) {
      toast(errorMessage(error, "That didn't work. Try again."));
    }
  }

  return (
    <Menu
      label={`Options for this chat with ${chat.withUser.name}`}
      buttonClassName={iconButtonStyles("sm")}
      trigger={<Ellipsis className="size-5" aria-hidden />}
      items={[
        chat.blockedByMe
          ? { label: `Unblock ${name}`, icon: UserCheck, onSelect: () => void toggle() }
          : { label: `Block ${name}`, icon: Ban, danger: true, onSelect: () => void toggle() },
      ]}
    />
  );
}
