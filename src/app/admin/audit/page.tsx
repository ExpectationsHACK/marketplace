import Link from "next/link";
import type { AuditEntry, ModerationActionType } from "@/lib/types";
import { api } from "@/lib/api/server";

export const metadata = { title: "Audit log" };

const ACTION: Record<ModerationActionType, { label: string; tone: string }> = {
  TAKEDOWN: { label: "Took down", tone: "text-negative" },
  RESTORE: { label: "Restored", tone: "text-accent" },
  DISMISS_REPORTS: { label: "Dismissed reports on", tone: "text-subdued" },
  APPROVE_VERIFICATION: { label: "Verified", tone: "text-accent" },
  REJECT_VERIFICATION: { label: "Rejected verification for", tone: "text-warning" },
  CHANGE_ROLE: { label: "Changed the role of", tone: "text-verified" },
};

export default async function AuditPage() {
  const entries = await api<AuditEntry[]>("/admin/audit?limit=100");

  if (entries.length === 0) return <p className="rounded-lg bg-surface p-5 text-subdued">No decisions yet.</p>;

  return (
    <section aria-labelledby="audit-heading">
      <h2 id="audit-heading" className="text-2xl font-bold tracking-[-0.02em]">
        Audit log
      </h2>
      <p className="mt-1 text-sm text-subdued">Every moderator decision, newest first. Entries can&apos;t be edited or deleted.</p>
      <table className="mt-4 w-full table-fixed text-left text-sm">
        <caption className="sr-only">Moderator decisions</caption>
        <thead>
          <tr className="border-b border-line text-subdued">
            <th scope="col" className="w-36 pb-2 font-normal">When</th>
            <th scope="col" className="pb-2 font-normal">Decision</th>
            <th scope="col" className="hidden w-[30%] pb-2 font-normal @3xl/main:table-cell">Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {entries.map((e) => {
            const action = ACTION[e.action];
            const href = e.targetType === "listing" ? `/listing/${e.targetId}` : `/profile/${e.targetId}`;
            return (
              <tr key={e.id} className="align-top">
                <td className="py-3 pr-3 text-subdued" suppressHydrationWarning>
                  {new Date(e.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </td>
                <td className="py-3 pr-3">
                  <span className="font-semibold">{e.actor.name}</span> <span className={action.tone}>{action.label}</span>{" "}
                  <Link href={href} className="font-semibold hover:underline">
                    {e.targetLabel ?? e.targetId}
                  </Link>
                  {e.note && <span className="mt-1 block text-subdued @3xl/main:hidden">“{e.note}”</span>}
                </td>
                <td className="hidden py-3 text-subdued @3xl/main:table-cell">{e.note ? `“${e.note}”` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
