import type { DeviceSession } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { DevicesView } from "./devices-view";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("account.devices") };
}

export default async function DevicesPage() {
  const { me } = await requireSession("/account/devices");
  const [sessions, t] = await Promise.all([api<DeviceSession[]>("/me/sessions"), getT(me.locale)]);
  return (
    <>
      <p className="text-subdued">
        {t("acct.devicesIntro")}
      </p>
      <DevicesView sessions={sessions} />
    </>
  );
}
