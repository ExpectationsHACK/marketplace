// Error tracking for the web app (Sentry), shared by the server and browser
// setups in src/instrumentation*.ts. Nothing loads unless a DSN is set, and
// what's sent is scrubbed: no cookies (the session lives there), no headers
// or bodies, no query strings, phone numbers masked, user id only.
import type { ErrorEvent } from "@sentry/nextjs";

const PHONE = /\+?\d[\d\s()-]{7,}\d/g;
const mask = (text: string) => text.replace(PHONE, (m) => `${m.slice(0, 4)}•••`);

export function scrub(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.headers;
    if (event.request.query_string) event.request.query_string = "[filtered]";
    // URLs carry ids, never secrets, but ?q= can hold what someone typed.
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  if (event.user) event.user = event.user.id ? { id: event.user.id } : {};
  if (event.message) event.message = mask(event.message);
  for (const ex of event.exception?.values ?? []) if (ex.value) ex.value = mask(ex.value);
  for (const crumb of event.breadcrumbs ?? []) if (crumb.message) crumb.message = mask(crumb.message);
  return event;
}

export function sentryOptions(dsn: string) {
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? 0),
    beforeSend: scrub,
  };
}

/** Reports an error caught by an error boundary; a no-op without a DSN. */
export function reportError(error: unknown) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
}
