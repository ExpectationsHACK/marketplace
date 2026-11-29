"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, CircleCheck, FileUp, Lock, ScanFace, Search, Smartphone } from "lucide-react";
import type { OtpSent, VerificationStatus } from "@/lib/types";
import { api, goToSignIn, isUnauthorized } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { uploadVerificationFile } from "@/lib/image";
import { toast } from "@/lib/toast-store";
import { buttonStyles, inputStyles, labelStyles } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { WizardDone, WizardFrame } from "@/components/wizard-frame";
import { DevCode } from "@/components/dev-code";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

const BENEFITS: { icon: (props: { className?: string }) => React.ReactNode; text: MessageKey }[] = [
  { icon: VerifiedBadgeIcon, text: "verify.benefitBadge" },
  { icon: Search, text: "verify.benefitSearch" },
  { icon: Lock, text: "verify.benefitPrivate" },
];

function VerifiedBadgeIcon({ className }: { className?: string }) {
  return <VerifiedBadge size={20} label={null} className={className} />;
}

const STEPS = [
  { key: "phone", title: "verify.stepPhone" as MessageKey, icon: Smartphone },
  { key: "id", title: "verify.stepId" as MessageKey, icon: FileUp },
  { key: "selfie", title: "verify.stepSelfie" as MessageKey, icon: ScanFace },
] as const;

function maskPhone(phone: string) {
  const d = phone.replace(/\s/g, "");
  return `${d.slice(0, 4)} ••• ${d.slice(-4)}`;
}

interface Picked {
  name: string;
}

export function VerifyWizard({ initial, meId, phone }: { initial: VerificationStatus; meId: string; phone: string }) {
  const t = useT();
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [step, setStep] = useState(initial.phoneVerified ? 1 : 0);
  const [codeSent, setCodeSent] = useState<OtpSent | null>(null);
  const [code, setCode] = useState("");
  const [idFile, setIdFile] = useState<Picked | null>(initial.hasIdDocument ? { name: t("verify.idUploaded") } : null);
  const [selfie, setSelfie] = useState<Picked | null>(initial.hasSelfie ? { name: t("verify.selfieUploaded") } : null);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call<T>(run: () => Promise<T>, fallback: string): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      return await run();
    } catch (err) {
      if (isUnauthorized(err)) goToSignIn();
      else setError(errorMessage(err, fallback));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function sendCode() {
    const sent = await call(() => api<OtpSent>("/me/verification/phone/request", { method: "POST" }), t("verify.sendFailed"));
    if (sent) {
      setCodeSent(sent);
      setCode("");
      toast(t("verify.codeSent"));
    }
  }

  const valid = [status.phoneVerified || code.length === 6, !!idFile, !!selfie][step];

  async function next(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!valid || busy) return;

    if (step === 0 && !status.phoneVerified) {
      const confirmed = await call(
        () => api<VerificationStatus>("/me/verification/phone/confirm", { method: "POST", body: { code } }),
        t("verify.codeFailed"),
      );
      if (!confirmed) return;
      setStatus(confirmed);
    }

    if (step < STEPS.length - 1) {
      setTouched(false);
      setStep(step + 1);
      return;
    }

    const submitted = await call(
      () =>
        api<VerificationStatus>("/me/verification/submit", { method: "POST" }),
      t("verify.submitFailed"),
    );
    if (submitted) {
      setStatus(submitted);
      router.refresh();
    }
  }

  const benefits = (
    <aside aria-label={t("verify.why")} className="h-fit rounded-lg bg-surface p-6">
      <h2 className="text-lg font-bold">{t("verify.whatYouGet")}</h2>
      <ul className="mt-4 space-y-4">
        {BENEFITS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex gap-3">
            <Icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
            <span className="text-subdued">{t(text)}</span>
          </li>
        ))}
      </ul>
    </aside>
  );

  if (status.verified) {
    return (
      <div className="grid grid-cols-1 gap-12 @4xl/main:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <VerifiedBadge size={64} label={null} />
          <h1 className="mt-6 text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("verify.done")}</h1>
          <p className="mt-3 max-w-xl text-subdued">
            {t("verify.doneBody")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/profile/${meId}`} className={buttonStyles("primary", "md")}>
              {t("verify.viewProfile")}
            </Link>
          </div>
        </div>
        {benefits}
      </div>
    );
  }

  if (status.status === "PENDING") {
    return (
      <div className="mx-auto max-w-md">
        <WizardDone title={t("verify.submitted")}>
          <p className="mt-3 text-subdued">
            {t("verify.submittedBody")}
          </p>
          <Link href="/dashboard" className={buttonStyles("primary", "md", "mt-8")}>
            {t("verify.backToHub")}
          </Link>
        </WizardDone>
      </div>
    );
  }

  const current = STEPS[step];

  return (
    <div className="grid grid-cols-1 gap-12 @4xl/main:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <div>
        <h1 className="mb-10 text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("verify.pageTitle")}</h1>
        {status.status === "REJECTED" && (
          <div className="mb-8 rounded-lg bg-surface p-4">
            <p className="font-bold">{t("verify.rejected")}</p>
            <p className="mt-1 text-sm text-subdued">
              {status.reviewNote ?? t("verify.rejectedBody")}
            </p>
          </div>
        )}
        <form onSubmit={next} noValidate>
          <WizardFrame
            step={step + 1}
            total={STEPS.length}
            title={t(current.title)}
            onBack={step > 0 ? () => setStep(step - 1) : undefined}
          >
            {current.key === "phone" &&
              (status.phoneVerified ? (
                <p className="flex items-center gap-2 font-semibold">
                  <CircleCheck className="size-5 text-accent" aria-hidden />
                  {t("verify.phoneConfirmed", { phone: maskPhone(phone) })}
                </p>
              ) : !codeSent ? (
                <div>
                  <p className="text-subdued">{t("verify.willText", { phone: maskPhone(phone) })}</p>
                  <button type="button" onClick={sendCode} disabled={busy} className={buttonStyles("outline", "md", "mt-6")}>
                    {busy ? t("state.sending") : t("signin.sendCode")}
                  </button>
                </div>
              ) : (
                <div>
                  <label htmlFor="verify-code" className={labelStyles}>
                    {t("signin.code")}
                  </label>
                  <input
                    id="verify-code"
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    aria-invalid={(touched && code.length !== 6) || undefined}
                    aria-describedby="code-hint"
                    className={`${inputStyles} tabular h-14 text-center text-2xl font-bold tracking-[0.5em]`}
                  />
                  <p id="code-hint" className={`mt-2 text-sm ${touched && code.length !== 6 ? "text-negative" : "text-subdued"}`}>
                    {touched && code.length !== 6 ? t("signin.codeInvalid") : t("verify.sentTo", { phone: maskPhone(phone) })}
                  </p>
                  {codeSent.devCode && <DevCode code={codeSent.devCode} />}
                  <button type="button" onClick={sendCode} disabled={busy} className="mt-3 text-sm font-bold text-fg hover:underline">
                    {t("verify.resend")}
                  </button>
                </div>
              ))}

            {current.key === "id" && (
              <FilePick
                id="verify-id"
                kind="id-document"
                icon={FileUp}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                prompt={t("verify.idPrompt")}
                hint={t("verify.idHint")}
                picked={idFile}
                onPick={setIdFile}
                invalid={touched && !idFile}
              />
            )}

            {current.key === "selfie" && (
              <FilePick
                id="verify-selfie"
                kind="selfie"
                icon={Camera}
                accept="image/jpeg,image/png,image/webp"
                capture="user"
                prompt={t("verify.selfiePrompt")}
                hint={t("verify.selfieHint")}
                picked={selfie}
                onPick={setSelfie}
                invalid={touched && !selfie}
              />
            )}

            {error && <p className="mt-4 text-sm text-negative">{error}</p>}
            {(current.key === "id" || current.key === "selfie") && (
              <p className="mt-4 flex items-center gap-2 text-sm text-subdued">
                <Lock className="size-4 shrink-0" aria-hidden />
                {t("verify.private")}
              </p>
            )}

            {(current.key !== "phone" || status.phoneVerified || codeSent) && (
              <button type="submit" disabled={busy} className={buttonStyles("primary", "md", "mt-10 w-full")}>
                {busy ? t("state.oneMoment") : step === STEPS.length - 1 ? t("verify.submit") : t("action.next")}
              </button>
            )}
          </WizardFrame>
        </form>
      </div>
      <div className="@4xl/main:pt-24">{benefits}</div>
    </div>
  );
}

function FilePick({
  id,
  kind,
  icon: Icon,
  accept,
  capture,
  prompt,
  hint,
  picked,
  onPick,
  invalid,
}: {
  id: string;
  kind: "id-document" | "selfie";
  icon: typeof FileUp;
  accept: string;
  capture?: "user";
  prompt: string;
  hint: string;
  picked: Picked | null;
  onPick: (file: Picked | null) => void;
  invalid: boolean;
}) {
  const t = useT();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await uploadVerificationFile(kind, file);
      onPick({ name: file.name });
    } catch (err) {
      if (isUnauthorized(err)) return goToSignIn();
      setError(errorMessage(err, t("verify.uploadFailed")));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label
        htmlFor={id}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-lg bg-surface px-6 py-10 text-center transition-colors hover:bg-surface-hi has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-fg ${
          invalid || error ? "shadow-[inset_0_0_0_1px_var(--color-negative)]" : "shadow-[inset_0_0_0_1px_var(--color-faint)]"
        }`}
      >
        <Icon className="size-8 text-fg" strokeWidth={1.5} aria-hidden />
        <span className="font-bold" aria-live="polite">
          {uploading ? t("photos.uploading") : (picked?.name ?? prompt)}
        </span>
        <span className="text-sm text-subdued">{picked ? t("verify.chooseDifferent") : hint}</span>
        <input
          id={id}
          type="file"
          accept={accept}
          capture={capture}
          disabled={uploading}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void choose(file);
          }}
        />
      </label>
      {error && <p className="mt-2 text-sm text-negative">{error}</p>}
      {!error && invalid && <p className="mt-2 text-sm text-negative">{t("verify.chooseFile")}</p>}
    </div>
  );
}
