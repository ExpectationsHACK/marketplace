import type { ShopStats } from "@/lib/types";

/**
 * The last 30 days at a glance: page views and WhatsApp taps (people who
 * went to order), with a bar per day. Counts are per visitor per day.
 */
export function ShopStatsPanel({ stats }: { stats: ShopStats }) {
  const peak = Math.max(1, ...stats.days.map((d) => d.views));
  const rate = stats.totals.views > 0 ? Math.round((stats.totals.whatsappTaps / stats.totals.views) * 100) : null;
  const first = new Date(stats.days[0].day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <section aria-labelledby="stats-heading" className="rounded-lg bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="stats-heading" className="text-xl font-bold">
          Last {stats.days.length} days
        </h3>
        <p className="text-sm text-subdued">Each visitor counts once a day. Your own visits don&apos;t count.</p>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-4">
        {[
          ["Shop views", stats.totals.views],
          ["WhatsApp taps", stats.totals.whatsappTaps],
          ["Followers", stats.followers],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-subdued">{label}</dt>
            <dd className="tabular text-3xl font-bold text-fg">{(value as number).toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>
      {rate !== null && (
        <p className="mt-2 text-sm text-subdued">
          <span className="tabular font-semibold text-fg">{rate}%</span> of visitors tapped through to WhatsApp.
        </p>
      )}
      <div className="mt-5">
        <div className="flex h-20 items-end gap-[3px]" role="img" aria-label={`Daily views over the last ${stats.days.length} days`}>
          {stats.days.map((d) => (
            <div
              key={d.day}
              title={`${d.day}: ${d.views} views, ${d.whatsappTaps} taps`}
              className="min-w-0 flex-1 rounded-t-sm bg-tint-hi"
              style={{ height: `${Math.max(4, (d.views / peak) * 100)}%` }}
            >
              {d.views > 0 && <div className="h-full w-full rounded-t-sm bg-fg/70" />}
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-subdued">
          <span>{first}</span>
          <span>Today</span>
        </div>
      </div>
    </section>
  );
}
