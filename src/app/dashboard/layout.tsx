import { requireSession } from "@/lib/api/server";
import { Avatar } from "@/components/ui/cover";
import { pagePad } from "@/components/shelf";
import { DashboardTabs } from "./dashboard-tabs";
import { getT } from "@/lib/i18n/server";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { me } = await requireSession("/dashboard");
  const t = await getT(me.locale);
  return (
    <div className={`${pagePad} pb-6 pt-6 sm:pt-10`}>
      <header className="flex items-center gap-4">
        <Avatar seed={me.id} name={me.name} image={me.avatarUrl} size={64} className="hidden sm:inline-flex" />
        <div className="min-w-0">
          <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("menu.sellerHub")}</h1>
          <p className="mt-1 text-subdued">{me.name}</p>
        </div>
      </header>
      <DashboardTabs />
      <div className="mt-8">{children}</div>
    </div>
  );
}
