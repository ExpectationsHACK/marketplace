"use client";

import type { ShopStats } from "@/lib/types";
import { useFormat } from "@/lib/i18n/client";

/**
 * The last 30 days at a glance: page views and WhatsApp taps (people who
 * went to order), with a bar per day. Counts are per visitor per day.
 */
export function ShopStatsPanel({ stats }: { stats: ShopStats }) {
  const peak = Math.max(1, ...stats.days.map((d) => d.views));
  const rate = stats.totals.views > 0 ? Math.round((stats.totals.whatsappTaps / stats.totals.views) * 100) : null;
  const f = useFormat();
  const t = f.t;
  const first = f.date(stats.days[0].day, { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <section aria-labelledby="stats-heading" className="rounded-lg bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="stats-heading" className="text-xl font-bold">
          {t("hub.lastDays", { n: stats.days.length })}
        </h3>
        <p className="text-sm text-subdued">{t("hub.statsNote")}</p>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-4">
        {[
          [t("hub.shopViews"), stats.totals.views],
          [t("hub.waTaps"), stats.totals.whatsappTaps],
          [t("hub.followersShort"), stats.followers],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-subdued">{label}</dt>
            <dd className="tabular text-3xl font-bold text-fg">{f.number(value as number)}</dd>
          </div>
        ))}
      </dl>
      {rate !== null && (
        <p className="mt-2 text-sm text-subdued">
          <span className="tabular font-semibold text-fg">{rate}%</span> {t("hub.tapRate")}
        </p>
      )}
      <div className="mt-5">
        <div className="flex h-20 items-end gap-[3px]" role="img" aria-label={t("hub.dailyViews", { n: stats.days.length })}>
          {stats.days.map((d) => (
            <div
              key={d.day}
              title={t("hub.dayTitle", { day: d.day, views: d.views, taps: d.whatsappTaps })}
              className="min-w-0 flex-1 rounded-t-sm bg-tint-hi"
              style={{ height: `${Math.max(4, (d.views / peak) * 100)}%` }}
            >
              {d.views > 0 && <div className="h-full w-full rounded-t-sm bg-fg/70" />}
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-subdued">
          <span>{first}</span>
          <span>{t("hub.today")}</span>
        </div>
      </div>
    </section>
  );
}
