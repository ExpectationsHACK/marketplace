import { notFound } from "next/navigation";
import type { SmsUsage } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";

export const metadata = { title: "SMS" };

/**
 * Texts sent per day: the one cost here that grows with every sign-in.
 * Admins only (moderators don't see the tab or the page).
 */
export default async function SmsUsagePage() {
  const { me } = await requireSession("/admin/sms");
  if (me.role !== "ADMIN") notFound();
  const usage = await api<SmsUsage>("/admin/sms/usage?days=14");
  const peak = Math.max(1, ...usage.days.map((d) => d.sent + d.failed));
  const total = usage.days.reduce((n, d) => n + d.sent, 0);
  const failed = usage.days.reduce((n, d) => n + d.failed, 0);
  const cost = usage.unitCost !== null ? usage.days.reduce((n, d) => n + (d.estimatedCost ?? 0), 0) : null;

  return (
    <div className="max-w-3xl space-y-6">
      <section aria-labelledby="sms-summary" className="rounded-lg bg-surface p-5">
        <h2 id="sms-summary" className="text-xl font-bold">
          Last 14 days
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 @2xl/main:grid-cols-4">
          <div>
            <dt className="text-sm text-subdued">Texts sent</dt>
            <dd className="tabular text-3xl font-bold">{total.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt className="text-sm text-subdued">Failed</dt>
            <dd className="tabular text-3xl font-bold">{failed.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt className="text-sm text-subdued">Estimated cost</dt>
            <dd className="tabular text-3xl font-bold">{cost !== null ? `${usage.currency} ${cost.toFixed(2)}` : "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-subdued">Provider</dt>
            <dd className="text-3xl font-bold">{usage.provider === "log" ? "Log only" : usage.provider === "africastalking" ? "Africa's Talking" : "Twilio"}</dd>
          </div>
        </dl>
        <ul className="mt-4 space-y-1 text-sm text-subdued">
          <li>{usage.alertAt > 0 ? `Admins are alerted once a day when texts pass ${usage.alertAt.toLocaleString("en-US")}.` : "No volume alert is set (SMS_DAILY_ALERT_AT)."}</li>
          <li>{usage.cap > 0 ? `Sending stops for the day at ${usage.cap.toLocaleString("en-US")} texts.` : "No daily cap is set (SMS_DAILY_CAP), so sending never stops on its own."}</li>
          {usage.unitCost === null && <li>Set SMS_UNIT_COST to your provider&apos;s price per text to see cost estimates.</li>}
          {usage.provider === "log" && <li>Codes are only written to the server log: no texts are being sent.</li>}
        </ul>
      </section>

      <section aria-labelledby="sms-days" className="rounded-lg bg-surface p-5">
        <h2 id="sms-days" className="text-xl font-bold">
          By day
        </h2>
        <table className="mt-4 w-full text-sm">
          <thead className="text-left text-subdued">
            <tr>
              <th scope="col" className="pb-2 font-normal">Day</th>
              <th scope="col" className="w-1/2 pb-2 font-normal">
                <span className="sr-only">Volume</span>
              </th>
              <th scope="col" className="pb-2 text-right font-normal">Sent</th>
              <th scope="col" className="pb-2 text-right font-normal">Failed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {[...usage.days].reverse().map((d) => (
              <tr key={d.day}>
                <td className="tabular py-2 pr-3 text-fg">{d.day}</td>
                <td className="py-2 pr-3" aria-hidden>
                  <div className="h-2 rounded-full bg-tint">
                    <div className="h-2 rounded-full bg-fg/70" style={{ width: `${((d.sent + d.failed) / peak) * 100}%` }} />
                  </div>
                </td>
                <td className="tabular py-2 text-right text-fg">{d.sent}</td>
                <td className={`tabular py-2 text-right ${d.failed ? "text-negative" : "text-subdued"}`}>{d.failed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
