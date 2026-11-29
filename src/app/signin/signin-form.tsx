"use client";

import { useState } from "react";
import type { OtpSent } from "@/lib/types";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { buttonStyles, fieldHeight, inputStyles, labelStyles } from "@/components/ui/button";
import { WizardFrame } from "@/components/wizard-frame";
import { DevCode } from "@/components/dev-code";
import { safeNext } from "@/lib/safe-next";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

type Step = "phone" | "code" | "name";

const TITLES: Record<Step, MessageKey> = {
  phone: "signin.stepPhone",
  code: "signin.stepCode",
  name: "signin.stepName",
};

function digits(value: string) {
  return value.replace(/\D/g, "");
}

/**
 * Phone number → one-time code → (first time only) your name. The code is
 * checked by /auth/session, which keeps the session in an httpOnly cookie.
 */
export function SignInForm({ next }: { next: string }) {
  const t = useT();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<OtpSent | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phoneOk = phone.trim().startsWith("+") && digits(phone).length >= 9;

  async function requestCode() {
    setBusy(true);
    setError(null);
    try {
      setSent(await api<OtpSent>("/auth/otp/request", { method: "POST", body: { phone: phone.trim() } }));
      setCode("");
      setStep("code");
    } catch (err) {
      setError(errorMessage(err, t("signin.sendFailed")));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: phone.trim(), code, ...(step === "name" ? { name: name.trim() } : {}) }),
      });
      if (!res.ok) throw await ApiError.from(res);
      // A full load, so every server-rendered part of the app picks up the session.
      window.location.replace(safeNext(next));
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.code === "NAME_REQUIRED") {
        setStep("name");
        return;
      }
      // A wrong or expired code (400) or too many tries (429): the API's message says which.
      if (step === "name" && err instanceof ApiError && err.status < 500) setStep("code");
      setError(errorMessage(err, t("signin.failed")));
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (step === "phone") {
      if (!phoneOk) return setError(t("signin.phoneInvalid"));
      void requestCode();
    } else if (step === "code") {
      if (code.length !== 6) return setError(t("signin.codeInvalid"));
      void verify();
    } else {
      if (name.trim().length < 2) return setError(t("signin.nameInvalid"));
      void verify();
    }
  }

  const stepNumber = { phone: 1, code: 2, name: 3 }[step];

  return (
    <form onSubmit={submit} noValidate>
      <WizardFrame
        step={stepNumber}
        total={step === "name" ? 3 : 2}
        title={t(TITLES[step])}
        onBack={
          step === "phone"
            ? undefined
            : () => {
                setError(null);
                setStep(step === "name" ? "code" : "phone");
              }
        }
      >
        {step === "phone" && (
          <div>
            <label htmlFor="signin-phone" className={labelStyles}>
              {t("signin.phone")}
            </label>
            <input
              id="signin-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              autoFocus
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+234 800 000 0000"
              aria-invalid={(!!error && !phoneOk) || undefined}
              aria-describedby="signin-phone-hint"
              className={`${inputStyles} ${fieldHeight}`}
            />
            <p id="signin-phone-hint" className="mt-2 text-sm text-subdued">
              {t("signin.phoneHint")}
            </p>
          </div>
        )}

        {step === "code" && (
          <div>
            <label htmlFor="signin-code" className={labelStyles}>
              {t("signin.code")}
            </label>
            <input
              id="signin-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-describedby="signin-code-hint"
              className={`${inputStyles} tabular h-14 text-center text-2xl font-bold tracking-[0.5em]`}
            />
            <p id="signin-code-hint" className="mt-2 text-sm text-subdued">
              {t("signin.codeHint", { phone: phone.trim(), minutes: Math.round((sent?.expiresInSeconds ?? 300) / 60) })}
            </p>
            {sent?.devCode && <DevCode code={sent.devCode} />}
            <button type="button" onClick={() => void requestCode()} disabled={busy} className="mt-3 text-sm font-bold text-fg hover:underline">
              {t("signin.resend")}
            </button>
          </div>
        )}

        {step === "name" && (
          <div>
            <label htmlFor="signin-name" className={labelStyles}>
              {t("signin.name")}
            </label>
            <input
              id="signin-name"
              autoComplete="name"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("signin.namePlaceholder")}
              className={`${inputStyles} ${fieldHeight}`}
            />
            <p className="mt-2 text-sm text-subdued">{t("signin.nameHint")}</p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-negative">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={buttonStyles("primary", "md", "mt-10 w-full")}>
          {busy ? t("state.oneMoment") : step === "phone" ? t("signin.sendCode") : step === "code" ? t("signin.submit") : t("signin.create")}
        </button>
      </WizardFrame>
    </form>
  );
}
