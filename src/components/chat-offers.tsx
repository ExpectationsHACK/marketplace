"use client";

import { useState } from "react";
import { CalendarClock, HandCoins, Tag, X } from "lucide-react";
import type { ConversationSummary, Message, OfferStatus } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { answerOffer, makeOffer, refreshChats, refreshThread } from "@/lib/chat-store";
import { api } from "@/lib/api/client";
import { MeetupForm } from "@/components/chat-meetup";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, chipStyles } from "@/components/ui/button";

const STATUS_COPY: Record<OfferStatus, string> = {
  PENDING: "Waiting for a reply",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
};

/**
 * An offer in the thread: the amount, and what can happen next. The other
 * person can accept or decline a pending offer; whoever made it can withdraw
 * it. Accepting is a promise to meet and buy; no money moves through Sokoni.
 */
export function OfferCard({ message, mine, compact = false }: { message: Message & { offer: NonNullable<Message["offer"]> }; mine: boolean; compact?: boolean }) {
  const { offer } = message;
  const [busy, setBusy] = useState(false);
  const pending = offer.status === "PENDING";

  async function answer(status: Exclude<OfferStatus, "PENDING">) {
    setBusy(true);
    try {
      await answerOffer(message.conversationId, message.id, status);
    } catch (error) {
      toast(errorMessage(error, "That didn't go through. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-lg bg-surface-hi ${compact ? "w-56 p-3" : "w-64 p-4"} ${pending ? "" : "opacity-80"}`}>
      <p className="flex items-center gap-1.5 text-xs font-bold text-subdued">
        <HandCoins className="size-4" aria-hidden />
        {mine ? "Your offer" : "Offer"}
      </p>
      <p className={`tabular mt-1 font-bold text-fg ${compact ? "text-xl" : "text-2xl"} ${offer.status === "WITHDRAWN" || offer.status === "DECLINED" ? "line-through decoration-2" : ""}`}>
        {formatPrice(offer.amount, offer.currency)}
      </p>
      {pending ? (
        mine ? (
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-sm text-subdued">{STATUS_COPY.PENDING}</span>
            <button type="button" disabled={busy} onClick={() => answer("WITHDRAWN")} className={buttonStyles("outline", "sm")}>
              Withdraw
            </button>
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => answer("ACCEPTED")} className={buttonStyles("primary", "sm", "flex-1")}>
              Accept
            </button>
            <button type="button" disabled={busy} onClick={() => answer("DECLINED")} className={buttonStyles("outline", "sm", "flex-1")}>
              Decline
            </button>
          </div>
        )
      ) : (
        <p className={`mt-1 text-sm font-semibold ${offer.status === "ACCEPTED" ? "text-fg" : "text-subdued"}`}>{STATUS_COPY[offer.status]}</p>
      )}
    </div>
  );
}

const BUYER_REPLIES = ["Is this still available?", "What's your lowest price?", "Where can we meet?", "Can you send more photos?"];
const SELLER_REPLIES = ["Yes, it's still available.", "The price is firm, sorry.", "Where works for you to meet?", "Sorry, it's been sold."];

/**
 * Above the composer: one-tap starters (they fill the box, so they can be
 * edited before sending) and, in a chat about a live listing, "Make an offer".
 */
export function ChatTools({ chat, meId, onPick, compact = false }: { chat: ConversationSummary; meId: string; onPick: (text: string) => void; compact?: boolean }) {
  const [mode, setMode] = useState<"replies" | "offer" | "meetup" | "sold">("replies");
  const offering = mode === "offer";
  const setOffering = (on: boolean) => setMode(on ? "offer" : "replies");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const listing = chat.listing;
  const selling = listing?.sellerId === meId;
  const canOffer = listing?.status === "ACTIVE";
  const canMarkSold = selling && canOffer && chat.canReply;
  const replies = selling ? SELLER_REPLIES : BUYER_REPLIES;
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setSending(true);
    try {
      await makeOffer(chat.id, value);
      setOffering(false);
      setAmount("");
    } catch (error) {
      toast(errorMessage(error, "Your offer didn't send. Try again."));
    } finally {
      setSending(false);
    }
  }

  async function markSold() {
    if (!listing) return;
    setSending(true);
    try {
      await api(`/listings/${encodeURIComponent(listing.id)}/sold`, { method: "POST", body: { buyerId: chat.withUser.id } });
      toast(`Marked sold to ${chat.withUser.name}. They can now leave you a verified review.`);
      setMode("replies");
      await Promise.all([refreshChats(), refreshThread(chat.id)]);
    } catch (error) {
      toast(errorMessage(error, "That didn't go through. Try again."));
    } finally {
      setSending(false);
    }
  }

  if (mode === "meetup") return <MeetupForm conversationId={chat.id} onDone={() => setMode("replies")} compact={compact} />;

  if (mode === "sold" && listing) {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${compact ? "mt-3" : "border-t border-line px-3 pt-3"}`}>
        <p className="w-full text-sm text-fg">
          Mark <strong className="font-bold">{listing.title}</strong> sold to <strong className="font-bold">{chat.withUser.name}</strong>? It leaves your feeds, and their review of
          you will show as a verified purchase.
        </p>
        <button type="button" disabled={sending} onClick={markSold} className={buttonStyles("primary", "sm")}>
          Mark sold
        </button>
        <button type="button" onClick={() => setMode("replies")} className={buttonStyles("ghost", "sm")}>
          Not yet
        </button>
      </div>
    );
  }

  if (offering && listing) {
    return (
      <form onSubmit={submit} className={`flex flex-wrap items-center gap-2 ${compact ? "mt-3" : "border-t border-line px-3 pt-3"}`}>
        <label htmlFor={`offer-${chat.id}`} className="w-full text-sm font-bold text-fg">
          {selling ? "Your price" : "Your offer"} <span className="font-normal text-subdued">· asking {formatPrice(listing.price, listing.currency)}</span>
        </label>
        <div className="flex h-10 min-w-0 flex-1 items-center rounded-full bg-surface-hi px-4 focus-within:shadow-[inset_0_0_0_2px_var(--color-fg)]">
          <span className="text-sm text-subdued">{listing.currency}</span>
          <input
            id={`offer-${chat.id}`}
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 10))}
            autoFocus
            autoComplete="off"
            placeholder="Amount"
            className="tabular h-full min-w-0 flex-1 bg-transparent pl-2 text-fg placeholder:text-hint focus:outline-none"
          />
        </div>
        <button type="submit" disabled={!valid || sending} className={buttonStyles("primary", "sm")}>
          Send offer
        </button>
        <button type="button" onClick={() => setOffering(false)} aria-label="Cancel offer" className="flex size-8 items-center justify-center rounded-full text-subdued hover:text-fg">
          <X className="size-4" aria-hidden />
        </button>
      </form>
    );
  }

  return (
    <div role="group" aria-label="Quick replies" className={`flex gap-2 overflow-x-auto [scrollbar-width:none] ${compact ? "mt-3 flex-wrap" : "border-t border-line px-3 pt-3"}`}>
      {canOffer && (
        <button type="button" onClick={() => setOffering(true)} className={chipStyles(false)}>
          <HandCoins className="size-4" aria-hidden />
          {selling ? "Offer a price" : "Make an offer"}
        </button>
      )}
      {chat.canReply && (
        <button type="button" onClick={() => setMode("meetup")} className={chipStyles(false)}>
          <CalendarClock className="size-4" aria-hidden />
          Suggest a meet-up
        </button>
      )}
      {canMarkSold && (
        <button type="button" onClick={() => setMode("sold")} className={chipStyles(false)}>
          <Tag className="size-4" aria-hidden />
          Sold to {chat.withUser.name.split(" ")[0]}
        </button>
      )}
      {replies.slice(0, compact ? 2 : replies.length).map((text) => (
        <button key={text} type="button" onClick={() => onPick(text)} className={chipStyles(false)}>
          {text}
        </button>
      ))}
    </div>
  );
}
