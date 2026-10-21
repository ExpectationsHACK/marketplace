"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronLeft, MessagesSquare, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useSession } from "@/lib/session";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { loadEarlier, markRead, openConversation, sendMessage, useChats, useThread } from "@/lib/chat-store";
import { Avatar, Cover } from "@/components/ui/cover";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { BlockedNotice, ChatMenu, MessageWarning } from "@/components/chat-safety";
import { ChatTools, OfferCard } from "@/components/chat-offers";
import { MeetupCard } from "@/components/chat-meetup";

function stamp(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * Inbox + thread. `withUser`/`listingId` (from ?with=&listing=) open or
 * create the right thread, so "Message" on a listing lands in context.
 */
export function MessagesInbox({ withUser, listingId }: { withUser?: string; listingId?: string }) {
  const { me } = useSession();
  const { status, chats } = useChats(!!me);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [mobileThread, setMobileThread] = useState(false);
  const [draft, setDraft] = useState("");
  const [opening, setOpening] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const openedFor = useRef<string | null>(null);

  // Deep link: open (or start) the thread with this person about this listing.
  useEffect(() => {
    if (!me || !withUser || withUser === me.id) return;
    const key = `${withUser}:${listingId ?? ""}`;
    if (openedFor.current === key) return;
    openedFor.current = key;
    setOpening(true);
    openConversation(withUser, listingId)
      .then((c) => {
        setActiveId(c.id);
        setMobileThread(true);
      })
      .catch((error) => toast(errorMessage(error, "We couldn't open that chat. Try again.")))
      .finally(() => setOpening(false));
  }, [withUser, listingId, me]);

  const active = chats.find((c) => c.id === activeId) ?? (withUser ? undefined : chats[0]);
  const threadState = useThread(active?.id ?? null);
  const messages = threadState?.thread?.messages ?? [];
  const newestId = messages.at(-1)?.id;

  // Opening a thread (a tap, or a deep link) reads it.
  useEffect(() => {
    if (activeId && active?.unread && threadState?.status === "ready") markRead(activeId);
  }, [activeId, active?.unread, threadState?.status]);

  // Scroll only the thread, never the page around it.
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
    // The newest message, not the count: loading earlier pages mustn't jump to the bottom.
  }, [active?.id, newestId, mobileThread]);

  async function showEarlier() {
    const thread = threadRef.current;
    if (!active || !thread) return;
    const fromBottom = thread.scrollHeight - thread.scrollTop;
    try {
      await loadEarlier(active.id);
      // Keep the reader where they were; the older messages appear above.
      requestAnimationFrame(() => {
        thread.scrollTop = thread.scrollHeight - fromBottom;
      });
    } catch (error) {
      toast(errorMessage(error, "We couldn't load earlier messages. Try again."));
    }
  }

  if (status === "idle" || status === "loading" || opening) {
    return <div className="h-[min(46rem,calc(100dvh-13rem))] min-h-[28rem] animate-pulse rounded-lg bg-surface" role="status" aria-busy aria-label="Loading your chats" />;
  }

  if (status === "error" && chats.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-lg bg-surface px-6 py-16 text-center">
        <p className="text-xl font-bold">We couldn&apos;t load your chats</p>
        <p className="mt-1 text-subdued">Check your connection — we&apos;ll keep trying.</p>
      </div>
    );
  }

  if (chats.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-lg bg-surface px-6 py-16 text-center">
        <MessagesSquare className="size-12 text-subdued" strokeWidth={1.25} aria-hidden />
        <p className="mt-4 text-xl font-bold">No conversations yet</p>
        <p className="mt-1 text-subdued">Message a seller from any listing and the thread lands here.</p>
        <Link href="/search" className={buttonStyles("primary", "sm", "mt-6")}>
          Browse listings
        </Link>
      </div>
    );
  }

  const other = active?.withUser;
  const listing = active?.listing;

  async function onSend(event: React.FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !active || !me) return;
    setDraft("");
    try {
      await sendMessage(active.id, me.id, body);
    } catch (error) {
      setDraft(body);
      toast(errorMessage(error, "Your message didn't send. Try again."));
    }
  }

  return (
    <div className="grid h-[min(46rem,calc(100dvh-13rem))] min-h-[28rem] grid-cols-1 overflow-hidden rounded-lg bg-surface @3xl/main:grid-cols-[20rem_minmax(0,1fr)]">
      <ul
        aria-label="Conversations"
        className={`pane-scroll min-h-0 overflow-y-auto border-line p-2 @3xl/main:border-r ${mobileThread ? "hidden @3xl/main:block" : ""}`}
      >
        {chats.map((c) => {
          const person = c.withUser;
          const selected = c.id === active?.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  setActiveId(c.id);
                  setMobileThread(true);
                }}
                aria-current={selected ? "true" : undefined}
                className={`flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors ${
                  selected ? "bg-tint-hi" : "hover:bg-tint"
                }`}
              >
                <Avatar seed={person.id} name={person.name} image={person.avatarUrl} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate font-semibold ${selected ? "text-accent" : "text-fg"}`}>{person.name}</span>
                    {c.unread && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                  </span>
                  <span className="block truncate text-sm text-subdued">
                    {c.listing ? `${c.listing.title} · ` : ""}
                    {c.lastMessage?.body ?? "New conversation"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <section
        aria-label={other ? `Conversation with ${other.name}` : "Conversation"}
        className={`flex min-h-0 flex-col ${mobileThread ? "" : "hidden @3xl/main:flex"}`}
      >
        {active && other ? (
          <>
            <header className="flex items-center gap-3 border-b border-line px-3 py-3 sm:px-4">
              <button
                type="button"
                onClick={() => setMobileThread(false)}
                aria-label="Back to conversations"
                className={iconButtonStyles("sm", "@3xl/main:hidden")}
              >
                <ChevronLeft className="size-6" aria-hidden />
              </button>
              <Link href={`/profile/${other.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
                <Avatar seed={other.id} name={other.name} image={other.avatarUrl} size={40} />
                <span className="flex min-w-0 items-center gap-1.5 font-bold">
                  <span className="truncate">{other.name}</span>
                  {other.verified && <VerifiedBadge size={16} label="ID verified" />}
                </span>
              </Link>
              <div className="ml-auto flex shrink-0 items-center gap-2">
              {listing && (
                <Link
                  href={`/listing/${listing.id}`}
                  className="hidden max-w-[16rem] items-center gap-2 rounded-md bg-tint p-1.5 pr-3 transition-colors hover:bg-tint-hi sm:flex"
                >
                  <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-9 shrink-0" decorative />
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-semibold">{listing.title}</span>
                    <span className="tabular block text-subdued">{formatPrice(listing.price, listing.currency)}</span>
                  </span>
                </Link>
              )}
              <ChatMenu chat={active} />
              </div>
            </header>

            <div ref={threadRef} className="pane-scroll min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-4 sm:px-4">
              <p className="mx-auto mb-4 flex max-w-md items-start gap-2 rounded-md bg-tint px-3 py-2 text-xs text-subdued">
                <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden />
                Meet in a public place and check the item before you pay. Sokoni will never ask for a code or your card PIN in chat.
              </p>
              {threadState?.hasEarlier && (
                <div className="flex justify-center pb-2">
                  <button type="button" onClick={showEarlier} disabled={threadState.loadingEarlier} className={buttonStyles("outline", "sm")}>
                    {threadState.loadingEarlier ? "Loading…" : "Load earlier messages"}
                  </button>
                </div>
              )}
              {threadState?.status === "ready" && messages.length === 0 && (
                <p className="py-6 text-center text-sm text-subdued">Say hello — ask about condition, pickup, or delivery.</p>
              )}
              {threadState?.status === "error" && (
                <p className="py-6 text-center text-sm text-subdued">We couldn&apos;t load these messages. We&apos;ll keep trying.</p>
              )}
              {messages.map((m) => {
                const mine = m.senderId === me?.id;
                const pending = m.id.startsWith("pending-");
                if (m.offer) {
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <OfferCard message={{ ...m, offer: m.offer }} mine={mine} />
                    </div>
                  );
                }
                if (m.meetup) {
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <MeetupCard message={{ ...m, meetup: m.meetup }} mine={mine} />
                    </div>
                  );
                }
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2 ${
                        mine ? "rounded-br-md bg-accent text-on-accent" : "rounded-bl-md bg-surface-hi text-fg"
                      } ${pending ? "opacity-70" : ""}`}
                    >
                      <p className="whitespace-pre-line break-words">{m.body}</p>
                      <p className={`mt-1 text-[0.6875rem] ${mine ? "text-black/65" : "text-subdued"}`} suppressHydrationWarning>
                        {pending ? "Sending…" : stamp(m.createdAt)}
                      </p>
                    </div>
                    {!mine && <MessageWarning warnings={m.warnings} />}
                  </div>
                );
              })}
            </div>

            {!active.canReply ? (
              <BlockedNotice chat={active} />
            ) : (
            <>
            {me && <ChatTools chat={active} meId={me.id} onPick={setDraft} />}
            <form onSubmit={onSend} className="flex items-center gap-2 p-3">
              <label htmlFor="message-draft" className="sr-only">
                Message {other.name}
              </label>
              <input
                id="message-draft"
                value={draft}
                maxLength={2000}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${other.name.split(" ")[0]}…`}
                autoComplete="off"
                className="h-11 flex-1 rounded-full bg-surface-hi px-4 text-fg placeholder:text-hint focus:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-fg)]"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-transform duration-100 hover:scale-[1.04] hover:bg-accent-hi disabled:opacity-40 disabled:hover:scale-100"
              >
                <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />
              </button>
            </form>
            </>
            )}
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-6 text-subdued">Pick a conversation</div>
        )}
      </section>
    </div>
  );
}
