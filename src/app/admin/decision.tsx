"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, inputStyles } from "@/components/ui/button";

export interface DecisionAction {
  label: string;
  /** API path (under /api) to POST to, with an optional { note }. */
  path: string;
  done: string;
  primary?: boolean;
}

/**
 * A moderator's decision: an optional note for the audit log and one pill per
 * action. Every decision is recorded with who made it; the page refreshes from
 * the server afterwards.
 */
export function Decision({ id, actions, notePlaceholder = "Note for the audit log (optional)" }: { id: string; actions: DecisionAction[]; notePlaceholder?: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function run(action: DecisionAction) {
    setBusy(action.label);
    try {
      await api(action.path, { method: "POST", body: note.trim() ? { note: note.trim() } : {} });
      toast(action.done);
      setNote("");
      router.refresh();
    } catch (error) {
      toast(errorMessage(error, "That didn't go through. Try again."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <label htmlFor={`note-${id}`} className="sr-only">
        Note
      </label>
      <input
        id={`note-${id}`}
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        placeholder={notePlaceholder}
        className={`${inputStyles} h-9 min-w-0 flex-1 basis-56 text-sm`}
      />
      {actions.map((a) => (
        <button
          key={a.label}
          type="button"
          disabled={busy !== null}
          onClick={() => run(a)}
          className={buttonStyles(a.primary ? "primary" : "outline", "sm")}
        >
          {busy === a.label ? "One moment…" : a.label}
        </button>
      ))}
    </div>
  );
}
