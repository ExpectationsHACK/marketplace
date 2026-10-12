import type { VerificationStatus } from "@/lib/types";
import { api, requireSession } from "@/lib/api/server";
import { VerifyWizard } from "./verify-wizard";

export const metadata = { title: "Get verified" };

export default async function VerifyPage() {
  const { me } = await requireSession("/verify");
  const status = await api<VerificationStatus>("/me/verification");
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:pt-12">
      <VerifyWizard initial={status} meId={me.id} phone={me.phone} />
    </div>
  );
}
