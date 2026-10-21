import { requireSession } from "@/lib/api/server";
import { pagePad } from "@/components/shelf";
import { AccountTabs } from "./account-tabs";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: { default: "Account", template: "%s · Account · Sokoni" } };

export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  const { me } = await requireSession("/account/profile");
  const t = await getT(me.locale);
  return (
    <div className={`${pagePad} max-w-3xl pb-6 pt-6 sm:pt-10`}>
      <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("account.title")}</h1>
      <AccountTabs />
      <div className="mt-8">{children}</div>
    </div>
  );
}
