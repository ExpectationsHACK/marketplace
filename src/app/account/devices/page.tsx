import type { DeviceSession } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { pagePad } from "@/components/shelf";
import { DevicesView } from "./devices-view";

export const metadata = { title: "Signed-in devices" };

export default async function DevicesPage() {
  await requireSession("/account/devices");
  const sessions = await api<DeviceSession[]>("/me/sessions");
  return (
    <div className={`${pagePad} max-w-3xl pb-6 pt-6 sm:pt-10`}>
      <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">Signed-in devices</h1>
      <p className="mt-2 text-subdued">
        Every phone and browser where you&apos;re signed in. If you don&apos;t recognise one, sign it out, or sign out everywhere.
      </p>
      <DevicesView sessions={sessions} />
    </div>
  );
}
