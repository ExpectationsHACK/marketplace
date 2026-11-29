"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";
import { buttonStyles, iconButtonStyles, inputStyles, labelStyles } from "@/components/ui/button";

const REASONS = ["scam", "prohibited", "wrong-category", "duplicate", "offensive", "other"] as const;

/** "Report listing": a reason and optional details, sent to the trust team. */
export function ReportDialog({ listingId, open, onClose }: { listingId: string; open: boolean; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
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
      setError(t("report.choose"));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await api(`/listings/${encodeURIComponent(listingId)}/reports`, {
        method: "POST",
        body: { reason, ...(details.trim() ? { details: details.trim() } : {}) },
      });
      toast(t("report.thanks"));
      onClose();
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      if (err instanceof ApiError && err.status === 409) {
        toast(t("report.already"));
        onClose();
        return;
      }
      setError(errorMessage(err, t("report.failed")));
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
            {t("report.title")}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("action.close")} className={iconButtonStyles("sm", "-mr-2 -mt-1")}>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm text-subdued">{t("report.private")}</p>

        <fieldset className="mt-5">
          <legend className={labelStyles}>{t("report.whatsWrong")}</legend>
          <div className="space-y-1">
            {REASONS.map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-tint">
                <input
                  type="radio"
                  name="reason"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="size-4 accent-accent"
                />
                {t(`report.${r}` as MessageKey)}
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor="report-details" className={`${labelStyles} mt-5`}>
          {t("report.detailsLabel")} <span className="font-normal text-subdued">{t("report.optional")}</span>
        </label>
        <textarea
          id="report-details"
          rows={3}
          maxLength={1000}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={t("report.details")}
          className={`${inputStyles} resize-y py-3`}
        />

        {error && <p className="mt-3 text-sm text-negative">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className={buttonStyles("outline", "sm")}>
            {t("action.cancel")}
          </button>
          <button type="submit" disabled={sending} className={buttonStyles("primary", "sm")}>
            {sending ? t("state.sending") : t("report.send")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
