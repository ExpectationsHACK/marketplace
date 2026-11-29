import { apiOrNull, requireSession } from "@/lib/api/server";
import { SHOP_CATEGORIES } from "@/lib/categories";
import { OnboardingWizard } from "./onboarding-wizard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("menu.openShop") };
}

export default async function OnboardingPage() {
  const { me, myShop } = await requireSession("/onboarding");
  const t = await getT(me.locale);
  // The API's suggestions; the built-in list only if that call fails.
  const categories = (await apiOrNull<string[]>("/categories/shops").catch(() => null)) ?? SHOP_CATEGORIES;
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:pt-12">
      <h1 className="text-[2rem] font-black leading-tight tracking-[-0.03em] sm:text-5xl">{t("onboard.title")}</h1>
      <p className="mt-2 max-w-xl text-subdued">{t("onboard.lede")}</p>
      <div className="mt-10">
        <OnboardingWizard existingShop={myShop} categories={categories.length ? categories : SHOP_CATEGORIES} />
      </div>
    </div>
  );
}
