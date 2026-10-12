/**
 * Development only. A development API (SMS_PROVIDER=log, OTP_DEV_ECHO=true)
 * echoes the one-time code instead of texting it; production never sends it
 * (the API refuses to start with OTP_DEV_ECHO on).
 */
export function DevCode({ code }: { code: string }) {
  return (
    <p className="mt-3 rounded-md bg-tint px-3 py-2 text-sm text-subdued">
      Development build: your code is <span className="tabular font-bold text-fg">{code}</span>
    </p>
  );
}
