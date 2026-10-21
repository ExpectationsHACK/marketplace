"use client";

import { useId, useState } from "react";
import { CalendarClock, MapPin, ShieldCheck, X } from "lucide-react";
import type { Message, MeetupStatus } from "@/lib/types";
import { answerMeetup, proposeMeetup } from "@/lib/chat-store";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles } from "@/components/ui/button";

const STATUS_COPY: Record<MeetupStatus, string> = {
  PROPOSED: "Waiting for a reply",
  ACCEPTED: "Agreed",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
};

/** In the reader's own clock, e.g. "Sat 25 Oct, 14:00". */
function when(iso: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** Shown beside every meet-up: Sokoni doesn't check places or people, so say what keeps a meeting safe. */
export function MeetupSafety({ compact = false }: { compact?: boolean }) {
  return (
    <p className={`mt-3 flex gap-2 text-subdued ${compact ? "text-xs" : "text-sm"}`}>
      <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>Meet in a busy public place, in daylight. Bring someone along, and check the item before you pay.</span>
    </p>
  );
}

/**
 * A suggested meet-up in the thread: when, where, and what can happen next.
 * The other person accepts or declines; either can cancel (before or after it's agreed).
 */
export function MeetupCard({ message, mine, compact = false }: { message: Message & { meetup: NonNullable<Message["meetup"]> }; mine: boolean; compact?: boolean }) {
  const { meetup } = message;
  const [busy, setBusy] = useState(false);
  const live = meetup.status === "PROPOSED" || meetup.status === "ACCEPTED";
  // When the card appeared: rendering stays pure, and a card left open past the time only matters on the next load.
  const [shownAt] = useState(() => Date.now());
  const past = new Date(meetup.at).getTime() < shownAt;

  async function answer(status: "ACCEPTED" | "DECLINED" | "CANCELLED") {
    setBusy(true);
    try {
      await answerMeetup(message.conversationId, message.id, status);
    } catch (error) {
      toast(errorMessage(error, "That didn't go through. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-lg bg-surface-hi ${compact ? "w-60 p-3" : "w-72 p-4"} ${live ? "" : "opacity-80"}`}>
      <p className="flex items-center gap-1.5 text-xs font-bold text-subdued">
        <CalendarClock className="size-4" aria-hidden />
        {mine ? "You suggested meeting" : "Suggested meeting"}
      </p>
      <p className={`mt-1 font-bold text-fg ${compact ? "text-base" : "text-lg"} ${live ? "" : "line-through decoration-2"}`}>
        <time dateTime={meetup.at}>{when(meetup.at)}</time>
      </p>
      <p className="mt-0.5 flex items-start gap-1.5 text-sm text-fg">
        <MapPin className="mt-0.5 size-4 shrink-0 text-subdued" aria-hidden />
        <span className="min-w-0 break-words">{meetup.place}</span>
      </p>
      {meetup.status === "PROPOSED" && !mine && !past ? (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => answer("ACCEPTED")} className={buttonStyles("primary", "sm", "flex-1")}>
            Accept
          </button>
          <button type="button" disabled={busy} onClick={() => answer("DECLINED")} className={buttonStyles("outline", "sm", "flex-1")}>
            Decline
          </button>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className={`text-sm font-semibold ${meetup.status === "ACCEPTED" ? "text-fg" : "text-subdued"}`}>{STATUS_COPY[meetup.status]}</span>
          {live && !past && (
            <button type="button" disabled={busy} onClick={() => answer("CANCELLED")} className={buttonStyles("outline", "sm")}>
              Cancel
            </button>
          )}
        </div>
      )}
      {live && !past && <MeetupSafety compact={compact} />}
    </div>
  );
}

/** A local date-time string for <input type="datetime-local">: `hours` from now on the hour, or (noon) tomorrow at 12:00, in daylight. */
function localInput(hoursFromNow: number | "noon") {
  const d = hoursFromNow === "noon" ? new Date(Date.now() + 86_400_000) : new Date(Date.now() + hoursFromNow * 3_600_000);
  if (hoursFromNow === "noon") d.setHours(12, 0, 0, 0);
  else d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The composer's "Suggest a meet-up" form. */
export function MeetupForm({ conversationId, onDone, compact = false }: { conversationId: string; onDone: () => void; compact?: boolean }) {
  const id = useId();
  const [at, setAt] = useState(() => localInput("noon"));
  const [place, setPlace] = useState("");
  const [sending, setSending] = useState(false);
  const valid = Boolean(at) && place.trim().length >= 3;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setSending(true);
    try {
      // The input is in the person's own clock; the API gets the exact moment.
      await proposeMeetup(conversationId, new Date(at).toISOString(), place.trim());
      onDone();
    } catch (error) {
      toast(errorMessage(error, "Your suggestion didn't send. Try again."));
    } finally {
      setSending(false);
    }
  }

  const field = "h-10 min-w-0 rounded-full bg-surface-hi px-4 text-fg placeholder:text-hint focus:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-fg)] [color-scheme:dark]";
  return (
    <form onSubmit={submit} className={`flex flex-wrap items-end gap-2 ${compact ? "mt-3" : "border-t border-line px-3 pt-3"}`}>
      <p className="w-full text-sm font-bold text-fg">Suggest a meet-up</p>
      <label className="flex min-w-[11rem] flex-1 flex-col gap-1 text-xs text-subdued" htmlFor={`${id}-at`}>
        When
        <input id={`${id}-at`} type="datetime-local" required value={at} min={localInput(1)} onChange={(e) => setAt(e.target.value)} className={field} />
      </label>
      <label className="flex min-w-[11rem] flex-[2] flex-col gap-1 text-xs text-subdued" htmlFor={`${id}-place`}>
        Where (a public place)
        <input
          id={`${id}-place`}
          value={place}
          maxLength={120}
          onChange={(e) => setPlace(e.target.value)}
          placeholder="e.g. Ikeja City Mall, main entrance"
          autoComplete="off"
          className={field}
        />
      </label>
      <div className="flex items-center gap-1">
        <button type="submit" disabled={!valid || sending} className={buttonStyles("primary", "sm")}>
          Suggest
        </button>
        <button type="button" onClick={onDone} aria-label="Cancel meet-up" className="flex size-8 items-center justify-center rounded-full text-subdued hover:text-fg">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <MeetupSafety compact />
    </form>
  );
}
