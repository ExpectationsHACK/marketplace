import type { BlockedPerson } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { BlockedList } from "./blocked-list";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("account.blocked") };
}

export default async function BlockedPage() {
  const { me } = await requireSession("/account/blocked");
  const [blocked, t] = await Promise.all([api<BlockedPerson[]>("/me/blocks"), getT(me.locale)]);
  return (
    <>
      <p className="text-subdued">
        {t("acct.blockedIntro")}
      </p>
      <BlockedList blocked={blocked} />
    </>
  );
}
