import type { Instrumentation } from "next";

// Server-side error tracking: Sentry, only when SENTRY_DSN is set (src/lib/sentry.ts scrubs reports).
const dsn = process.env.SENTRY_DSN;

export async function register() {
  if (!dsn) return;
  const [Sentry, { sentryOptions }] = await Promise.all([import("@sentry/nextjs"), import("@/lib/sentry")]);
  Sentry.init(sentryOptions(dsn));
}

/** Errors in server components, route handlers and proxy.ts. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
