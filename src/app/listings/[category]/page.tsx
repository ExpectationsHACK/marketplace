import { notFound } from "next/navigation";
import type { CategoryInfo, Listing, Page } from "@/lib/types";
import { api } from "@/lib/api/server";
import { categoryMeta, isCategory } from "@/lib/categories";
import { CategoryView } from "./category-view";
import { SORTS, type Sort } from "./sorts";

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: PageProps<"/listings/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const meta = categoryMeta[category];
  return { title: meta.label, description: meta.blurb };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/listings/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();

  // Filters live in the URL, so a filtered view can be shared and survives a refresh.
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const city = first(raw.city) || null;
  const verifiedOnly = first(raw.verified) === "1";
  const sort: Sort = SORTS.some((s) => s.id === first(raw.sort)) ? (first(raw.sort) as Sort) : "newest";
  const page = Math.max(1, Number.parseInt(first(raw.page) ?? "1", 10) || 1);

  const query = new URLSearchParams({ category, sort, page: String(page), limit: String(PAGE_SIZE) });
  if (city) query.set("city", city);
  if (verifiedOnly) query.set("verifiedOnly", "true");

  const [allCategories, results] = await Promise.all([api<CategoryInfo[]>("/categories"), api<Page<Listing>>(`/listings?${query}`)]);
  const info = allCategories.find((c) => c.key === category);

  return (
    <CategoryView
      category={category}
      liveCount={info?.liveCount ?? 0}
      cities={info?.cities ?? []}
      filters={{ city, verifiedOnly, sort }}
      results={results}
    />
  );
}
