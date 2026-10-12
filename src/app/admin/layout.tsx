import { notFound } from "next/navigation";
import { requireSession } from "@/lib/api/server";
import { pagePad } from "@/components/shelf";
import { AdminTabs } from "./admin-tabs";

export const metadata = { title: { default: "Moderation", template: "%s · Moderation · Sokoni" } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { me } = await requireSession("/admin");
  // Staff only; to everyone else this page doesn't exist.
  if (me.role === "USER") notFound();
  return (
    <div className={`${pagePad} pb-6 pt-6 sm:pt-10`}>
      <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">Moderation</h1>
      <p className="mt-1 text-subdued">Signed in as {me.name}. Every decision here is recorded with your name.</p>
      <AdminTabs />
      <div className="mt-8">{children}</div>
    </div>
  );
}
