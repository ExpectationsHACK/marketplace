"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, inputStyles, labelStyles } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

const WORDS: (MessageKey | null)[] = [null, "review.word1", "review.word2", "review.word3", "review.word4", "review.word5"];

/** "Leave a review": shown only to people who've actually dealt with this person. */
export function ReviewForm({ userId, firstName, invited = false }: { userId: string; firstName: string; invited?: boolean }) {
  const t = useT();
  const word = (n: number) => (WORDS[n] ? t(WORDS[n]!) : "");
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  // Arrived from "marked sold to you": bring the form into view.
  useEffect(() => {
    if (invited) formRef.current?.scrollIntoView({ block: "center" });
  }, [invited]);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = hover || rating;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!rating) return setError(t("review.chooseRating"));
    setBusy(true);
    setError(null);
    try {
      await api(`/users/${encodeURIComponent(userId)}/reviews`, {
        method: "POST",
        body: { rating, ...(comment.trim() ? { comment: comment.trim() } : {}) },
      });
      toast(t("review.posted", { name: firstName }));
      router.refresh();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, t("review.failed")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="mt-4 max-w-2xl rounded-lg bg-surface p-5">
      <h3 className="font-bold">{t("review.title", { name: firstName })}</h3>
      <fieldset className="mt-3">
        <legend className="sr-only">{t("review.rating")}</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(n)}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="peer sr-only" />
              <Star
                aria-hidden
                className={`size-7 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-fg ${
                  n <= shown ? "fill-accent text-accent" : "text-faint"
                }`}
              />
              <span className="sr-only">
                {t(n === 1 ? "review.star" : "review.stars", { n, word: word(n) })}
              </span>
            </label>
          ))}
          <span className="ml-2 text-sm text-subdued" aria-hidden>
            {word(shown)}
          </span>
        </div>
      </fieldset>
      <label htmlFor="review-comment" className={`${labelStyles} mt-4`}>
        {t("review.comment")} <span className="font-normal text-subdued">{t("report.optional")}</span>
      </label>
      <textarea
        id="review-comment"
        rows={3}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t("review.commentPlaceholder")}
        className={`${inputStyles} resize-y py-3`}
      />
      {error && <p className="mt-2 text-sm text-negative">{error}</p>}
      <button type="submit" disabled={busy} className={buttonStyles("primary", "sm", "mt-4")}>
        {busy ? t("review.posting") : t("review.submit")}
      </button>
    </form>
  );
}

/** The reviewed person's public answer; they can write or edit it from their own profile. */
export function ReviewReply({ reviewId, reply, canReply }: { reviewId: string; reply?: { body: string; at: string }; canReply: boolean }) {
  const t = useT();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(reply?.body ?? "");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      await api(`/reviews/${encodeURIComponent(reviewId)}/reply`, { method: "PUT", body: { body: body.trim() } });
      toast(t("review.replied"));
      setEditing(false);
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, t("review.replyFailed")));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="mt-3">
        <label htmlFor={`reply-${reviewId}`} className="sr-only">
          {t("review.replyLabel")}
        </label>
        <textarea
          id={`reply-${reviewId}`}
          autoFocus
          rows={2}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("review.replyPlaceholder")}
          className={`${inputStyles} resize-y py-2 text-sm`}
        />
        <div className="mt-2 flex gap-2">
          <button type="submit" disabled={busy || !body.trim()} className={buttonStyles("primary", "sm")}>
            {busy ? t("review.posting") : t("review.replyPost")}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={buttonStyles("ghost", "sm", "px-2")}>
            {t("action.cancel")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <>
      {reply && (
        <div className="mt-3 border-l-2 border-line pl-3">
          <p className="text-xs font-bold text-subdued">{t("review.replyFrom")}</p>
          <p className="mt-1 text-sm leading-relaxed text-fg">{reply.body}</p>
        </div>
      )}
      {canReply && (
        <button type="button" onClick={() => setEditing(true)} className="mt-3 text-sm font-bold text-subdued hover:text-fg hover:underline">
          {reply ? t("review.replyEdit") : t("review.reply")}
        </button>
      )}
    </>
  );
}
