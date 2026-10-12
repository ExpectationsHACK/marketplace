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

const BENEFITS = [
  { icon: VerifiedBadgeIcon, text: "A blue verified badge on your listings, shop, and profile" },
  { icon: Search, text: "Higher placement in search and category browsing" },
  { icon: Lock, text: "Your documents are used only to confirm it's you, never shown to buyers" },
];

function VerifiedBadgeIcon({ className }: { className?: string }) {
  return <VerifiedBadge size={20} label={null} className={className} />;
}

const STEPS = [
  { key: "phone", title: "Confirm your phone number", icon: Smartphone },
  { key: "id", title: "Upload a government ID", icon: FileUp },
  { key: "selfie", title: "Take a quick selfie", icon: ScanFace },
] as const;

function maskPhone(phone: string) {
  const d = phone.replace(/\s/g, "");
  return `${d.slice(0, 4)} ••• ${d.slice(-4)}`;
}

interface Picked {
  name: string;
}

export function VerifyWizard({ initial, meId, phone }: { initial: VerificationStatus; meId: string; phone: string }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [step, setStep] = useState(initial.phoneVerified ? 1 : 0);
  const [codeSent, setCodeSent] = useState<OtpSent | null>(null);
  const [code, setCode] = useState("");
  const [idFile, setIdFile] = useState<Picked | null>(initial.hasIdDocument ? { name: "ID document uploaded" } : null);
  const [selfie, setSelfie] = useState<Picked | null>(initial.hasSelfie ? { name: "Selfie uploaded" } : null);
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
    const sent = await call(() => api<OtpSent>("/me/verification/phone/request", { method: "POST" }), "We couldn't send a code. Try again.");
    if (sent) {
      setCodeSent(sent);
      setCode("");
      toast("Code sent");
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
        "That code didn't work. Check it and try again.",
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
      "We couldn't submit your documents. Try again.",
    );
    if (submitted) {
      setStatus(submitted);
      router.refresh();
    }
  }

  const benefits = (
    <aside aria-label="Why verify" className="h-fit rounded-lg bg-surface p-6">
      <h2 className="text-lg font-bold">What verification gets you</h2>
      <ul className="mt-4 space-y-4">
        {BENEFITS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex gap-3">
            <Icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
            <span className="text-subdued">{text}</span>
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
          <h1 className="mt-6 text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">You&apos;re verified</h1>
          <p className="mt-3 max-w-xl text-subdued">
            Your phone, ID, and selfie have been checked. Buyers see the blue badge next to your name on every listing, your shop,
            and your profile.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/profile/${meId}`} className={buttonStyles("primary", "md")}>
              View your profile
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
        <WizardDone title="Submitted for review">
          <p className="mt-3 text-subdued">
            A moderator checks your ID and selfie, usually within 24 hours. The badge appears on your listings and shop as soon as
            you&apos;re approved.
          </p>
          <Link href="/dashboard" className={buttonStyles("primary", "md", "mt-8")}>
            Back to seller hub
          </Link>
        </WizardDone>
      </div>
    );
  }

  const current = STEPS[step];

  return (
    <div className="grid grid-cols-1 gap-12 @4xl/main:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <div>
        <h1 className="mb-10 text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">Get verified</h1>
        {status.status === "REJECTED" && (
          <div className="mb-8 rounded-lg bg-surface p-4">
            <p className="font-bold">Your last submission wasn&apos;t approved</p>
            <p className="mt-1 text-sm text-subdued">
              {status.reviewNote ?? "The photos couldn't be matched. Try again with clear, well-lit pictures."}
            </p>
          </div>
        )}
        <form onSubmit={next} noValidate>
          <WizardFrame
            step={step + 1}
            total={STEPS.length}
            title={current.title}
            onBack={step > 0 ? () => setStep(step - 1) : undefined}
          >
            {current.key === "phone" &&
              (status.phoneVerified ? (
                <p className="flex items-center gap-2 font-semibold">
                  <CircleCheck className="size-5 text-accent" aria-hidden />
                  {maskPhone(phone)} is confirmed
                </p>
              ) : !codeSent ? (
                <div>
                  <p className="text-subdued">We&apos;ll text a 6-digit code to {maskPhone(phone)}.</p>
                  <button type="button" onClick={sendCode} disabled={busy} className={buttonStyles("outline", "md", "mt-6")}>
                    {busy ? "Sending…" : "Send code"}
                  </button>
                </div>
              ) : (
                <div>
                  <label htmlFor="verify-code" className={labelStyles}>
                    6-digit code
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
                    {touched && code.length !== 6 ? "Enter all 6 digits." : `Sent by SMS to ${maskPhone(phone)}.`}
                  </p>
                  {codeSent.devCode && <DevCode code={codeSent.devCode} />}
                  <button type="button" onClick={sendCode} disabled={busy} className="mt-3 text-sm font-bold text-fg hover:underline">
                    Resend code
                  </button>
                </div>
              ))}

            {current.key === "id" && (
              <FilePick
                id="verify-id"
                kind="id-document"
                icon={FileUp}
                accept="image/jpeg,image/png,image/webp,application/pdf"
                prompt="National ID, passport, or driver's licence"
                hint="A clear photo or PDF, all four corners visible."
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
                prompt="Take or upload a selfie"
                hint="Face the camera in good light. We match it to your ID photo."
                picked={selfie}
                onPick={setSelfie}
                invalid={touched && !selfie}
              />
            )}

            {error && <p className="mt-4 text-sm text-negative">{error}</p>}
            {(current.key === "id" || current.key === "selfie") && (
              <p className="mt-4 flex items-center gap-2 text-sm text-subdued">
                <Lock className="size-4 shrink-0" aria-hidden />
                Stored privately. Only Sokoni&apos;s verification team can open it.
              </p>
            )}

            {(current.key !== "phone" || status.phoneVerified || codeSent) && (
              <button type="submit" disabled={busy} className={buttonStyles("primary", "md", "mt-10 w-full")}>
                {busy ? "One moment…" : step === STEPS.length - 1 ? "Submit for review" : "Next"}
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
      setError(errorMessage(err, "We couldn't upload that file. Try a JPG, PNG or PDF under 5 MB."));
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
          {uploading ? "Uploading…" : (picked?.name ?? prompt)}
        </span>
        <span className="text-sm text-subdued">{picked ? "Tap to choose a different file" : hint}</span>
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
      {!error && invalid && <p className="mt-2 text-sm text-negative">Choose a file to continue.</p>}
    </div>
  );
}
