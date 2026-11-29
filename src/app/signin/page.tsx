import { redirect } from "next/navigation";
import { getSessionOrNull } from "@/lib/api/server";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";
import { SignInForm } from "./signin-form";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("signin.submit") };
}

export default async function SignInPage({ searchParams }: PageProps<"/signin">) {
  const next = safeNext((await searchParams).next);
  if (await getSessionOrNull()) redirect(next);
  const t = await getT();

  return (
    <div className="mx-auto max-w-md px-4 pb-10 pt-8 sm:px-6 lg:pt-16">
      <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("signin.title")}</h1>
      <p className="mt-2 text-subdued">{t("signin.lede")}</p>
      <div className="mt-10">
        <SignInForm next={next} />
      </div>
    </div>
  );
}
