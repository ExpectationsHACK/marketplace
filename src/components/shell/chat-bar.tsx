"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, MessageCircle, MessagesSquare, PanelRight, Reply } from "lucide-react";
import { seedColor } from "@/lib/placeholder";
import { useSession } from "@/lib/session";
import { itemChats, panelFits, replyIn, selectChat, setPanelOpen, useChatUi, useChats } from "@/lib/chat-store";
import { Cover } from "@/components/ui/cover";
import { buttonStyles, iconButtonStyles } from "@/components/ui/button";
import { SaveButton } from "@/components/library-actions";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { useT } from "@/lib/i18n/client";

function ago(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  return `${Math.floor(mins / 1440)}d`;
}

/**
 * The persistent bottom bar (Spotify desktop's slot), used for the deal
 * you're negotiating: the item and who it's with, the latest message and
 * the two ways to answer (reply here, or continue on WhatsApp), and
 * switching between chats. On phones it's a compact bar above the tabs.
 */
export function ChatBar() {
  const router = useRouter();
  const t = useT();
  const { me } = useSession();
  const ui = useChatUi();
  const { status, chats: all } = useChats(!!me);
  const chats = itemChats(all);
  const index = Math.max(0, chats.findIndex((c) => c.id === ui.selectedId));
  const chat = chats[index];
  const listing = chat?.listing;
  const other = chat?.withUser;
  const last = chat?.lastMessage;
  const lastFrom = last ? (last.senderId === me?.id ? t("bar.you") : other?.name.split(" ")[0]) : "";
  const whatsapp = chat?.whatsappNumber;
  const loading = !!me && (status === "idle" || status === "loading");
  const threadHref = other ? `/messages?with=${other.id}${chat?.listingId ? `&listing=${chat.listingId}` : ""}` : "/messages";

  const step = (delta: number) => {
    if (chats.length < 2) return;
    selectChat(chats[(index + delta + chats.length) % chats.length].id);
  };
  const reply = () => (chat && panelFits() ? replyIn(chat.id) : router.push(threadHref));

  return (
    <>
      <footer
        aria-label={t("bar.label")}
        className="hidden h-[4.5rem] grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-6 px-2 lg:grid"
      >
        {/* Left: the item */}
        <div className="flex min-w-0 items-center gap-3 pl-2">
          {chat && listing ? (
            <>
              <Link href={`/listing/${listing.id}`} className="shrink-0" aria-label={listing.title}>
                <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-14" decorative />
              </Link>
              <div className="min-w-0">
                <Link href={`/listing/${listing.id}`} className="block truncate text-sm font-semibold text-fg hover:underline">
                  {listing.title}
                </Link>
                {other && (
                  <Link href={`/profile/${other.id}`} className="block truncate text-xs text-subdued hover:text-fg hover:underline">
                    {t("bar.chatWith", { name: other.name })}
                  </Link>
                )}
              </div>
              <SaveButton listing={listing} variant="small" />
            </>
          ) : loading ? (
            <>
              <span className="size-14 shrink-0 animate-pulse rounded-[4px] bg-surface" aria-hidden />
              <span className="sr-only">{t("chat.loading")}</span>
            </>
          ) : (
            <>
              <span className="flex size-14 shrink-0 items-center justify-center rounded-[4px] bg-surface">
                <MessagesSquare className="size-6 text-subdued" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{me ? t("panel.noneYet") : t("bar.chatWithSellers")}</p>
                <p className="truncate text-xs text-subdued">{me ? t("bar.fromListing") : t("bar.signIn")}</p>
              </div>
            </>
          )}
        </div>

        {/* Center: latest message + how to answer */}
        <div className="flex min-w-0 flex-col items-center gap-1.5">
          {chat ? (
            <>
              <p className="w-full max-w-[34rem] truncate text-center text-xs text-subdued">
                {last ? (
                  <>
                    <span className="font-semibold text-fg">{lastFrom}:</span> {last.body}{" "}
                    <span suppressHydrationWarning>· {ago(last.createdAt)}</span>
                  </>
                ) : (
                  t("bar.noMessages")
                )}
              </p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={reply} className={buttonStyles("primary", "sm", "h-8")}>
                  <Reply className="-ml-1 size-4" strokeWidth={2.5} aria-hidden />
                  {t("bar.reply")}
                </button>
                {whatsapp && listing && (
                  <WhatsAppButton
                    number={whatsapp}
                    variant="outline"
                    size="sm"
                    className="h-8"
                    label={t("panel.continueWa")}
                    message={t("panel.waFollowUp", { name: other?.name.split(" ")[0] ?? t("wa.there"), title: listing.title })}
                  />
                )}
              </div>
            </>
          ) : loading ? null : (
            <p className="text-sm text-subdued">{t("bar.prompt")}</p>
          )}
        </div>

        {/* Right: switch chats, open details */}
        <div className="flex items-center justify-end gap-2 pr-2">
          {chats.length > 1 && (
            <div className="flex items-center gap-1 text-xs text-subdued">
              <button type="button" onClick={() => step(-1)} aria-label={t("bar.previous")} className={iconButtonStyles("sm")}>
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <span className="tabular whitespace-nowrap">{t("bar.position", { n: index + 1, count: chats.length })}</span>
              <button type="button" onClick={() => step(1)} aria-label={t("bar.next")} className={iconButtonStyles("sm")}>
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setPanelOpen(!ui.panelOpen)}
            aria-pressed={ui.panelOpen}
            className={`hidden h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors xl:inline-flex ${
              ui.panelOpen ? "bg-tint-hi text-fg" : "text-subdued hover:text-fg"
            }`}
          >
            <PanelRight className="size-4" aria-hidden />
            {t("bar.details")}
          </button>
          <Link href="/messages" className="whitespace-nowrap text-sm font-semibold text-subdued hover:text-fg hover:underline">
            {t("bar.all")}
          </Link>
        </div>
      </footer>

      {/* Phones: compact bar above the tabs, tinted with the item's color */}
      {chat && listing && (
        <div
          className="mini-chat fixed inset-x-2 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-40 overflow-hidden rounded-md shadow-[0_8px_24px_rgb(0_0_0/0.5)] lg:hidden"
          style={{ backgroundColor: `color-mix(in srgb, ${seedColor(listing.id)} 42%, #121212)` }}
        >
          <Link href={threadHref} className="flex items-center gap-3 p-2 pr-3">
            <Cover seed={listing.id} image={listing.images[0]} title={listing.title} category={listing.category} className="size-10 shrink-0" decorative />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-fg">{listing.title}</span>
              <span className="block truncate text-xs text-fg/75">
                {last ? `${lastFrom}: ${last.body}` : t("bar.chatWith", { name: other?.name ?? t("bar.theSeller") })}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-fg">
              <MessageCircle className="size-4" aria-hidden />
              {t("bar.reply")}
            </span>
          </Link>
        </div>
      )}
    </>
  );
}
