"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, iconButtonStyles, inputStyles, labelStyles } from "@/components/ui/button";

const REASONS = [
  { id: "scam", label: "Looks like a scam" },
  { id: "prohibited", label: "Prohibited item or service" },
  { id: "wrong-category", label: "Wrong category" },
  { id: "duplicate", label: "Posted more than once" },
  { id: "offensive", label: "Offensive or abusive" },
  { id: "other", label: "Something else" },
] as const;

/** "Report listing": a reason and optional details, sent to the trust team. */
export function ReportDialog({ listingId, open, onClose }: { listingId: string; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<(typeof REASONS)[number]["id"] | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason) {
      setError("Choose what's wrong with this listing.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      await api(`/listings/${encodeURIComponent(listingId)}/reports`, {
        method: "POST",
        body: { reason, ...(details.trim() ? { details: details.trim() } : {}) },
      });
      toast("Thanks — our trust team will review this listing");
      onClose();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      if (err instanceof ApiError && err.status === 409) {
        toast("You've already reported this listing");
        onClose();
        return;
      }
      setError(errorMessage(err, "We couldn't send your report. Try again."));
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="report-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg bg-surface p-0 text-fg shadow-[0_16px_48px_rgb(0_0_0/0.6)] backdrop:bg-black/70"
    >
      <form onSubmit={submit} className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="report-title" className="text-2xl font-bold tracking-[-0.02em]">
            Report this listing
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className={iconButtonStyles("sm", "-mr-2 -mt-1")}>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm text-subdued">Reports are private. The seller isn&apos;t told who sent them.</p>

        <fieldset className="mt-5">
          <legend className={labelStyles}>What&apos;s wrong?</legend>
          <div className="space-y-1">
            {REASONS.map((r) => (
              <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-tint">
                <input
                  type="radio"
                  name="reason"
                  value={r.id}
                  checked={reason === r.id}
                  onChange={() => setReason(r.id)}
                  className="size-4 accent-accent"
                />
                {r.label}
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor="report-details" className={`${labelStyles} mt-5`}>
          Details <span className="font-normal text-subdued">(optional)</span>
        </label>
        <textarea
          id="report-details"
          rows={3}
          maxLength={1000}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="What happened? Anything that helps us check."
          className={`${inputStyles} resize-y py-3`}
        />

        {error && <p className="mt-3 text-sm text-negative">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("outline", "sm")}>
            Cancel
          </button>
          <button type="submit" disabled={sending} className={buttonStyles("primary", "sm")}>
            {sending ? "Sending…" : "Send report"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
