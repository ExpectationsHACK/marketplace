"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, MessagesSquare, X } from "lucide-react";
import type { ConversationSummary } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";
import { seedColor } from "@/lib/placeholder";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toast-store";
import { errorMessage } from "@/lib/api/errors";
import { itemChats, markRead, panelFits, selectChat, sendMessage, setPanelOpen, useChatUi, useChats, useThread } from "@/lib/chat-store";
import { Avatar, Cover } from "@/components/ui/cover";
import { TrustRing } from "@/components/ui/trust-ring";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { SaveButton } from "@/components/library-actions";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { MessageWarning } from "@/components/chat-safety";
import { ChatTools, OfferCard } from "@/components/chat-offers";
import { MeetupCard } from "@/components/chat-meetup";

/**
 * The right-hand view (Spotify desktop's now-playing slot), showing the
 * chat in focus: the item, the latest messages with a reply box, who you're
 * dealing with and their trust, and your other chats. Visibility is pure CSS
 * (html[data-panel="open"], ≥1280px) so it never flashes on load.
 */
export function ChatPanel() {
  const { me } = useSession();
  const { t } = useFormat();
  const ui = useChatUi();
  const chats = itemChats(useChats(!!me).chats);
  const chat = chats.find((c) => c.id === ui.selectedId) ?? chats[0];
  // The panel is hidden by CSS when closed or too narrow; only a visible panel loads and reads threads.
  const visible = ui.panelOpen && panelFits();

  return (
    <aside aria-label={t("panel.label")} className="chat-panel min-h-0 flex-col overflow-hidden rounded-pane bg-canvas">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
        <h2 className="truncate font-bold">{chat ? t("panel.yourChat") : t("panel.chats")}</h2>
        <button type="button" onClick={() => setPanelOpen(false)} aria-label={t("panel.close")} className={iconButtonStyles("sm")}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="pane-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {chat ? (
          <ChatDetail
            key={chat.id}
            chat={chat}
            myId={me?.id ?? ""}
            visible={visible}
            others={chats.filter((c) => c.id !== chat.id)}
            focusSignal={ui.focusComposer}
          />
        ) : (
          <div className="pt-2">
            <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-surface">
              <MessagesSquare className="size-20 text-subdued" strokeWidth={1.25} aria-hidden />
            </div>
            <h3 className="mt-5 text-2xl font-bold tracking-[-0.02em]">{t("panel.noneYet")}</h3>
            <p className="mt-2 text-sm text-subdued">
              {me ? t("panel.noneBody") : t("panel.signInBody")}
            </p>
            <Link href={me ? "/search" : "/signin"} className={buttonStyles("outline", "sm", "mt-5")}>
              {me ? t("chat.browse") : t("top.signIn")}
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}

function ChatDetail({
  chat,
  myId,
  visible,
  others,
  focusSignal,
}: {
  chat: ConversationSummary;
  myId: string;
  visible: boolean;
  others: ConversationSummary[];
  focusSignal: number;
}) {
  const f = useFormat();
  const { t } = f;
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const thread = useThread(visible ? chat.id : null)?.thread;
  const { listing, withUser: other, whatsappNumber: whatsapp } = chat;
  const recent = thread ? thread.messages.slice(-4) : chat.lastMessage ? [chat.lastMessage] : [];

  // Seen in the open panel counts as read.
  useEffect(() => {
    if (visible && thread && chat.unread) markRead(chat.id);
  }, [visible, thread, chat.unread, chat.id]);

  // "Reply" in the bottom bar focuses the box here.
  useEffect(() => {
    if (focusSignal) inputRef.current?.focus();
  }, [focusSignal]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    try {
      await sendMessage(chat.id, myId, body);
    } catch (error) {
      setDraft(body);
      toast(errorMessage(error, t("chat.sendFailed")));
    }
  }

  return (
    <div className="space-y-4">
      {listing && (
        <>
          <Link href={`/listing/${listing.id}`} className="block" aria-label={listing.title}>
            <Cover
              seed={listing.id}
              image={listing.images[0]}
              title={listing.title}
              category={listing.category}
              className="aspect-[4/3] w-full"
              rounded="rounded-lg"
              decorative
            />
          </Link>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="tabular text-2xl font-bold leading-tight">{f.price(listing.price, listing.currency)}</p>
              <Link href={`/listing/${listing.id}`} className="mt-1 line-clamp-2 font-semibold hover:underline">
                {listing.title}
              </Link>
              <p className="mt-0.5 text-sm text-subdued">{listing.location.city}</p>
            </div>
            <SaveButton listing={listing} variant="small" />
          </div>
        </>
      )}

      <section aria-labelledby="panel-messages" className="rounded-lg bg-surface p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="panel-messages" className="font-bold">
            {t("panel.messages")}
          </h3>
          <Link
            href={`/messages?with=${other.id}${chat.listingId ? `&listing=${chat.listingId}` : ""}`}
            className="text-sm font-bold text-subdued hover:text-fg hover:underline"
          >
            {t("panel.openChat")}
          </Link>
        </div>
        <ul className="mt-3 space-y-2">
          {recent.length === 0 && <li className="text-sm text-subdued">{t("panel.noMessages")}</li>}
          {recent.map((m) => {
            const mine = m.senderId === myId;
            if (m.offer) {
              return (
                <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                  <OfferCard message={{ ...m, offer: m.offer }} mine={mine} compact />
                </li>
              );
            }
            if (m.meetup) {
              return (
                <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                  <MeetupCard message={{ ...m, meetup: m.meetup }} mine={mine} compact />
                </li>
              );
            }
            return (
              <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-sm ${
                    mine ? "rounded-br-md bg-accent text-on-accent" : "rounded-bl-md bg-surface-hi text-fg"
                  }`}
                >
                  {m.body}
                </p>
                {!mine && <MessageWarning warnings={m.warnings} compact />}
              </li>
            );
          })}
        </ul>
        {!chat.canReply ? (
          <p className="mt-3 text-sm text-subdued">
            {chat.blockedByMe ? t("panel.blockedByMe") : t("panel.cantReply")}
          </p>
        ) : (
        <>
        <ChatTools chat={chat} meId={myId} onPick={(text) => { setDraft(text); inputRef.current?.focus(); }} compact />
        <form onSubmit={send} className="mt-3 flex items-center gap-2">
          <label htmlFor="panel-reply" className="sr-only">
            {t("panel.replyTo", { name: other.name })}
          </label>
          <input
            id="panel-reply"
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("panel.replyPlaceholder")}
            autoComplete="off"
            className="h-10 min-w-0 flex-1 rounded-full bg-surface-hi px-4 text-sm text-fg placeholder:text-hint focus:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-fg)]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label={t("panel.sendReply")}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-transform hover:scale-[1.04] disabled:opacity-40"
          >
            <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />
          </button>
        </form>
        </>
        )}
        {whatsapp && listing && (
          <WhatsAppButton
            number={whatsapp}
            variant="outline"
            size="sm"
            className="mt-3 w-full"
            label={t("panel.continueWa")}
            message={t("panel.waFollowUp", { name: other.name.split(" ")[0], title: listing.title })}
          />
        )}
      </section>

      <section aria-labelledby="panel-seller" className="overflow-hidden rounded-lg bg-surface">
        <div className="relative h-20" style={{ backgroundColor: seedColor(other.id) }}>
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 to-black/50" aria-hidden />
          <h3 id="panel-seller" className="absolute bottom-3 left-4 font-bold">
            {listing?.sellerId === myId ? t("panel.aboutBuyer") : t("panel.aboutSeller")}
          </h3>
        </div>
        <div className="p-4">
          <Link href={`/profile/${other.id}`} className="flex items-center gap-3 hover:underline">
            <Avatar seed={other.id} name={other.name} image={other.avatarUrl} size={40} />
            <span className="flex min-w-0 items-center gap-1.5 font-bold">
              <span className="truncate">{other.name}</span>
              {other.verified && <VerifiedBadge size={16} label={t("verified.id")} />}
            </span>
          </Link>
          <div className="mt-4">
            <TrustRing score={other.trustScore} verified={other.verified} size={40} showLabel />
          </div>
          {other.responseTime && (
            <p className="mt-3 text-sm text-subdued">{other.responseTime[0].toUpperCase() + other.responseTime.slice(1)}</p>
          )}
        </div>
      </section>

      {others.length > 0 && (
        <section aria-labelledby="panel-others" className="rounded-lg bg-surface p-4">
          <h3 id="panel-others" className="font-bold">
            {t("panel.others")}
          </h3>
          <ul className="mt-3">
            {others.map((c) => {
              const l = c.listing;
              const who = c.withUser;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => selectChat(c.id)}
                    className="flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-tint"
                  >
                    {l && <Cover seed={l.id} image={l.images[0]} title={l.title} category={l.category} className="size-12 shrink-0" decorative />}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{l?.title ?? t("panel.chat")}</span>
                      <span className="block truncate text-xs text-subdued">{t("panel.withName", { name: who.name })}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
