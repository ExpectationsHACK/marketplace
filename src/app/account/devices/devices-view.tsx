"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Monitor, Smartphone } from "lucide-react";
import type { DeviceSession } from "@/lib/types";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast-store";
import { forgetThisDevice } from "@/lib/pwa";
import { buttonStyles } from "@/components/ui/button";

const isPhone = (device: string) => /Android|iPhone/.test(device);

export function DevicesView({ sessions }: { sessions: DeviceSession[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function signOutOne(id: string) {
    setBusy(id);
    try {
      await api(`/me/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
      toast("That device is signed out");
      router.refresh();
    } catch (err) {
      toast(errorMessage(err, "We couldn't sign that device out. Try again."));
    } finally {
      setBusy(null);
    }
  }

  async function everywhere() {
    setBusy("all");
    // The API drops every device's push subscription too; this also clears what this browser saved.
    await forgetThisDevice();
    const res = await fetch("/auth/session?everywhere=1", { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setBusy(null);
      toast("We couldn't sign out your other devices. Try again.");
      return;
    }
    // This device is signed out too; a full load drops everything personal on the page.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/signin?next=/account/devices");
  }

  return (
    <>
      <ul className="mt-6 divide-y divide-line overflow-hidden rounded-lg bg-surface">
        {sessions.map((s) => {
          const Icon = isPhone(s.device) ? Smartphone : Monitor;
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-4 p-4">
              <Icon className="size-6 shrink-0 text-subdued" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-fg">
                  {s.device}
                  {s.current && <span className="ml-2 rounded-full bg-tint px-2 py-0.5 text-xs font-bold text-fg">This device</span>}
                </p>
                <p className="text-sm text-subdued" suppressHydrationWarning>
                  Signed in {timeAgo(s.createdAt)} · last used {timeAgo(s.lastUsedAt)}
                </p>
              </div>
              {!s.current && (
                <button type="button" disabled={busy !== null} onClick={() => signOutOne(s.id)} className={buttonStyles("outline", "sm")}>
                  {busy === s.id ? "Signing out…" : "Sign out"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="everywhere-heading" className="mt-8 rounded-lg bg-surface p-5">
        <h2 id="everywhere-heading" className="text-xl font-bold">
          Sign out everywhere
        </h2>
        <p className="mt-1 text-sm text-subdued">
          Ends every session at once, this one included. Use it if your phone was lost or someone else may have signed in.
        </p>
        {confirming ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy !== null} onClick={everywhere} className={buttonStyles("primary", "sm")}>
              <LogOut className="-ml-1 size-4" aria-hidden />
              {busy === "all" ? "Signing out…" : "Yes, sign out everywhere"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={buttonStyles("ghost", "sm")}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={buttonStyles("outline", "sm", "mt-4")}>
            Sign out everywhere
          </button>
        )}
      </section>
    </>
  );
}
