import type { DeviceSession } from "@/lib/types";
import { api } from "@/lib/api/server";
import { DevicesView } from "./devices-view";

export const metadata = { title: "Signed-in devices" };

export default async function DevicesPage() {
  const sessions = await api<DeviceSession[]>("/me/sessions");
  return (
    <>
      <p className="text-subdued">
        Every phone and browser where you&apos;re signed in. If you don&apos;t recognise one, sign it out, or sign out everywhere.
      </p>
      <DevicesView sessions={sessions} />
    </>
  );
}
