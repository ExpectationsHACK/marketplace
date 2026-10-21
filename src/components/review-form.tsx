"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, inputStyles, labelStyles } from "@/components/ui/button";

const WORDS = ["", "Poor", "Fair", "Okay", "Good", "Excellent"];

/** "Leave a review": shown only to people who've actually dealt with this person. */
export function ReviewForm({ userId, firstName, invited = false }: { userId: string; firstName: string; invited?: boolean }) {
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
    if (!rating) return setError("Choose a rating from 1 to 5 stars.");
    setBusy(true);
    setError(null);
    try {
      await api(`/users/${encodeURIComponent(userId)}/reviews`, {
        method: "POST",
        body: { rating, ...(comment.trim() ? { comment: comment.trim() } : {}) },
      });
      toast(`Thanks, your review of ${firstName} is up`);
      router.refresh();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, "We couldn't post your review. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="mt-4 max-w-2xl rounded-lg bg-surface p-5">
      <h3 className="font-bold">Review {firstName}</h3>
      <fieldset className="mt-3">
        <legend className="sr-only">Rating</legend>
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
                {n} {n === 1 ? "star" : "stars"}, {WORDS[n]}
              </span>
            </label>
          ))}
          <span className="ml-2 text-sm text-subdued" aria-hidden>
            {WORDS[shown]}
          </span>
        </div>
      </fieldset>
      <label htmlFor="review-comment" className={`${labelStyles} mt-4`}>
        What was it like? <span className="font-normal text-subdued">(optional)</span>
      </label>
      <textarea
        id="review-comment"
        rows={3}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Was the item as described? How was the handover?"
        className={`${inputStyles} resize-y py-3`}
      />
      {error && <p className="mt-2 text-sm text-negative">{error}</p>}
      <button type="submit" disabled={busy} className={buttonStyles("primary", "sm", "mt-4")}>
        {busy ? "Posting…" : "Post review"}
      </button>
    </form>
  );
}

/** The reviewed person's public answer; they can write or edit it from their own profile. */
export function ReviewReply({ reviewId, reply, canReply }: { reviewId: string; reply?: { body: string; at: string }; canReply: boolean }) {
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
      toast("Reply posted");
      setEditing(false);
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, "Your reply didn't post. Try again."));
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="mt-3">
        <label htmlFor={`reply-${reviewId}`} className="sr-only">
          Your reply
        </label>
        <textarea
          id={`reply-${reviewId}`}
          autoFocus
          rows={2}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Thank them, or explain what happened."
          className={`${inputStyles} resize-y py-2 text-sm`}
        />
        <div className="mt-2 flex gap-2">
          <button type="submit" disabled={busy || !body.trim()} className={buttonStyles("primary", "sm")}>
            {busy ? "Posting…" : "Post reply"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={buttonStyles("ghost", "sm", "px-2")}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <>
      {reply && (
        <div className="mt-3 border-l-2 border-line pl-3">
          <p className="text-xs font-bold text-subdued">Reply from the seller</p>
          <p className="mt-1 text-sm leading-relaxed text-fg">{reply.body}</p>
        </div>
      )}
      {canReply && (
        <button type="button" onClick={() => setEditing(true)} className="mt-3 text-sm font-bold text-subdued hover:text-fg hover:underline">
          {reply ? "Edit your reply" : "Reply"}
        </button>
      )}
    </>
  );
}
