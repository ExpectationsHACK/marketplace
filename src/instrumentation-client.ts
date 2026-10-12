// Browser error tracking: Sentry, only when NEXT_PUBLIC_SENTRY_DSN is set at
// build time. Loaded lazily, so pages without a DSN carry none of its code.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  void Promise.all([import("@sentry/nextjs"), import("@/lib/sentry")]).then(([Sentry, { sentryOptions }]) => {
    Sentry.init(sentryOptions(dsn));
  });
}
