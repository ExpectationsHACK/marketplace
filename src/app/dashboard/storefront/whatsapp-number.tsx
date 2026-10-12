"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { OtpSent, Storefront } from "@/lib/types";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { toast } from "@/lib/toast-store";
import { buttonStyles, fieldHeight, inputStyles, labelStyles } from "@/components/ui/button";
import { DevCode } from "@/components/dev-code";

/**
 * The shop's WhatsApp number is where buyers pay, so changing it is a two-step
 * flow: the new number gets a code and proves it before orders go there.
 * (Switching back to your own sign-in number needs no code.)
 */
export function WhatsAppNumber({ storefront }: { storefront: Storefront }) {
  const router = useRouter();
  const [step, setStep] = useState<"view" | "number" | "code">("view");
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<(OtpSent & { whatsappNumber: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = `/storefronts/${encodeURIComponent(storefront.id)}`;

  function reset() {
    setStep("view");
    setNumber("");
    setCode("");
    setSent(null);
    setError(null);
  }

  async function done(message: string) {
    toast(message);
    reset();
    router.refresh();
  }

  async function requestCode() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<OtpSent & { whatsappNumber: string }>(`${path}/whatsapp/request`, { method: "POST", body: { whatsappNumber: number.trim() } });
      setSent(res);
      setStep("code");
    } catch (err) {
      if (err instanceof ApiError && err.code === "NO_CONFIRMATION_NEEDED") {
        // Your own sign-in number (or the current one): already proven.
        try {
          await api(path, { method: "PATCH", body: { whatsappNumber: number.trim() } });
          await done("WhatsApp number saved");
        } catch (inner) {
          setError(errorMessage(inner));
        }
      } else {
        setError(errorMessage(err, "We couldn't send a code. Try again."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await api(`${path}/whatsapp/confirm`, { method: "POST", body: { whatsappNumber: number.trim(), code } });
      await done("WhatsApp number confirmed. New orders go there now.");
    } catch (err) {
      setError(errorMessage(err, "That code didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  if (step === "view") {
    return (
      <div>
        <p className={labelStyles}>WhatsApp number</p>
        <div className="flex items-center gap-3">
          <span className="tabular flex-1 truncate text-fg">{storefront.whatsappNumber}</span>
          <button type="button" onClick={() => setStep("number")} className={buttonStyles("outline", "sm")}>
            Change
          </button>
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-subdued">
          <ShieldCheck className="size-3.5 text-accent" aria-hidden />
          Confirmed. Orders and questions go here.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-md bg-surface-hi p-4">
      {step === "number" ? (
        <>
          <label htmlFor="new-whatsapp" className={labelStyles}>
            New WhatsApp number
          </label>
          <input
            id="new-whatsapp"
            type="tel"
            inputMode="tel"
            autoFocus
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="+234 800 000 0000"
            className={`${inputStyles} ${fieldHeight}`}
          />
          <p className="mt-1.5 text-xs text-subdued">We&apos;ll text it a code. Orders keep going to the current number until it&apos;s confirmed.</p>
        </>
      ) : (
        <>
          <label htmlFor="whatsapp-code" className={labelStyles}>
            Code sent to {sent?.whatsappNumber}
          </label>
          <input
            id="whatsapp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={`${inputStyles} tabular h-12 text-center text-xl font-bold tracking-[0.5em]`}
          />
          {sent?.devCode && <DevCode code={sent.devCode} />}
        </>
      )}
      {error && <p className="mt-2 text-sm text-negative">{error}</p>}
      <div className="mt-3 flex gap-2">
        {step === "number" ? (
          <button type="button" disabled={busy || number.replace(/\D/g, "").length < 9} onClick={requestCode} className={buttonStyles("primary", "sm")}>
            {busy ? "Sending…" : "Send code"}
          </button>
        ) : (
          <button type="button" disabled={busy || code.length !== 6} onClick={confirm} className={buttonStyles("primary", "sm")}>
            {busy ? "Confirming…" : "Confirm number"}
          </button>
        )}
        <button type="button" onClick={reset} className={buttonStyles("ghost", "sm", "px-2")}>
          Cancel
        </button>
      </div>
    </div>
  );
}
