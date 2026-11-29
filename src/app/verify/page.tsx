import type { VerificationStatus } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { VerifyWizard } from "./verify-wizard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("verify.pageTitle") };
}

export default async function VerifyPage() {
  const { me } = await requireSession("/verify");
  const status = await api<VerificationStatus>("/me/verification");
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:pt-12">
      <VerifyWizard initial={status} meId={me.id} phone={me.phone} />
    </div>
  );
}
