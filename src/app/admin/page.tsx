import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { VerificationQueueItem } from "@/lib/types";
import { api } from "@/lib/api/server";
import { Avatar } from "@/components/ui/cover";
import { DocumentView } from "./document-view";
import { Decision } from "./decision";

export const metadata = { title: "Verifications" };

function when(iso?: string) {
  return iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
}

export default async function VerificationQueuePage() {
  const queue = await api<VerificationQueueItem[]>("/admin/verifications?status=PENDING");

  if (queue.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-surface p-5">
        <ShieldCheck className="size-6 text-accent" aria-hidden />
        <p className="font-semibold">No one is waiting for verification.</p>
      </div>
    );
  }

  return (
    <section aria-labelledby="verifications-heading">
      <h2 id="verifications-heading" className="text-2xl font-bold tracking-[-0.02em]">
        Waiting for review <span className="tabular text-subdued">{queue.length}</span>
      </h2>
      <p className="mt-1 text-sm text-subdued">Oldest first. Check that the face, name and number match before approving.</p>
      <ul className="mt-4 space-y-4">
        {queue.map((v) => (
          <li key={v.userId} className="rounded-lg bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href={`/profile/${v.userId}`} className="flex min-w-0 items-center gap-3 hover:underline">
                <Avatar seed={v.user.id} name={v.user.name} image={v.user.avatarUrl} size={40} />
                <span className="min-w-0">
                  <span className="block truncate font-bold">{v.user.name}</span>
                  <span className="tabular block text-sm text-subdued">{v.user.phone}</span>
                </span>
              </Link>
              <span className="text-sm text-subdued" suppressHydrationWarning>
                Submitted {when(v.submittedAt)}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 @3xl/main:grid-cols-2">
              {v.idDocument ? <DocumentView src={v.idDocument} label="ID document" /> : <p className="text-sm text-subdued">No ID document</p>}
              {v.selfie ? <DocumentView src={v.selfie} label="Selfie" /> : <p className="text-sm text-subdued">No selfie</p>}
            </div>
            <Decision
              id={v.userId}
              notePlaceholder="Note (shown to them if you reject)"
              actions={[
                { label: "Approve", path: `/admin/verifications/${v.userId}/approve`, done: `${v.user.name} is verified`, primary: true },
                { label: "Reject", path: `/admin/verifications/${v.userId}/reject`, done: `${v.user.name}'s documents were rejected` },
              ]}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
