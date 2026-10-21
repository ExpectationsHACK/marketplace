"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { BuyerCandidate, Listing } from "@/lib/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast-store";
import { Avatar } from "@/components/ui/cover";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { buttonStyles } from "@/components/ui/button";

const ELSEWHERE = "";

/**
 * "Mark as sold": who bought it? Anyone who chatted with the seller about it,
 * or someone else. Naming the buyer lets them leave a verified-purchase review.
 */
export function MarkSoldDialog({ listing, onClose, onDone }: { listing: Listing | null; onClose: () => void; onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [buyers, setBuyers] = useState<BuyerCandidate[] | null>(null);
  const [choice, setChoice] = useState(ELSEWHERE);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (listing && !dialog.open) dialog.showModal();
    if (!listing && dialog.open) dialog.close();
    if (!listing) return;
    let live = true;
    api<BuyerCandidate[]>(`/listings/${encodeURIComponent(listing.id)}/buyers`).then(
      (rows) => {
        if (!live) return;
        setBuyers(rows);
        setChoice(rows[0]?.id ?? ELSEWHERE);
      },
      () => live && setBuyers([]),
    );
    return () => {
      live = false;
      setBuyers(null);
    };
  }, [listing]);

  async function confirm() {
    if (!listing) return;
    setBusy(true);
    try {
      await api(`/listings/${encodeURIComponent(listing.id)}/sold`, { method: "POST", body: choice ? { buyerId: choice } : {} });
      const buyer = buyers?.find((b) => b.id === choice);
      toast(buyer ? `Marked sold to ${buyer.name}` : "Marked as sold");
      onDone();
      onClose();
    } catch (error) {
      toast(errorMessage(error, "That didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} aria-labelledby={`${id}-title`} onClose={onClose} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg bg-menu p-0 text-fg backdrop:bg-black/70">
      {listing && (
        <div className="p-6">
          <h2 id={`${id}-title`} className="text-xl font-bold tracking-[-0.01em]">
            Who bought it?
          </h2>
          <p className="mt-1 text-sm text-subdued">{listing.title}</p>
          <fieldset className="mt-5">
            <legend className="sr-only">Buyer</legend>
            {buyers === null ? (
              <p className="text-sm text-subdued" aria-busy="true">
                Loading the people you chatted with…
              </p>
            ) : (
              <ul className="space-y-1">
                {buyers.map((b) => (
                  <li key={b.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-tint has-[:checked]:bg-tint-hi">
                      <input type="radio" name={`${id}-buyer`} value={b.id} checked={choice === b.id} onChange={() => setChoice(b.id)} className="accent-[var(--color-accent)]" />
                      <Avatar seed={b.id} name={b.name} image={b.avatarUrl} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 font-semibold">
                          <span className="truncate">{b.name}</span>
                          {b.verified && <VerifiedBadge size={14} label="ID verified" />}
                        </span>
                        <span className="block text-xs text-subdued">Last message {timeAgo(b.lastMessageAt)}</span>
                      </span>
                    </label>
                  </li>
                ))}
                <li>
                  <label className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-tint has-[:checked]:bg-tint-hi">
                    <input type="radio" name={`${id}-buyer`} value={ELSEWHERE} checked={choice === ELSEWHERE} onChange={() => setChoice(ELSEWHERE)} className="accent-[var(--color-accent)]" />
                    <span className="font-semibold">Someone else, or not through Sokoni</span>
                  </label>
                </li>
              </ul>
            )}
          </fieldset>
          <p className="mt-4 text-sm text-subdued">The buyer you pick can leave you a review marked as a verified purchase. They&apos;ll get a notification.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={buttonStyles("ghost", "sm")}>
              Cancel
            </button>
            <button type="button" disabled={busy || buyers === null} onClick={confirm} className={buttonStyles("primary", "sm")}>
              Mark as sold
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
