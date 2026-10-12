/**
 * Development only. No SMS provider is connected yet, so a development API
 * echoes the one-time code; production never sends it (the API refuses to
 * start with OTP_DEV_ECHO on).
 */
export function DevCode({ code }: { code: string }) {
  return (
    <p className="mt-3 rounded-md bg-tint px-3 py-2 text-sm text-subdued">
      Development build: your code is <span className="tabular font-bold text-fg">{code}</span>
    </p>
  );
}
