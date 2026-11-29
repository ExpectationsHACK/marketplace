import { notFound } from "next/navigation";
import type { CategoryInfo, Listing, Page } from "@/lib/types";
import { api } from "@/lib/api/server";
import { isCategory } from "@/lib/categories";
import { getFormat } from "@/lib/i18n/server";
import { CategoryView } from "./category-view";
import { SORTS, type Sort } from "./sorts";

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: PageProps<"/listings/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const f = await getFormat();
  return { title: f.category(category), description: f.blurb(category) };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/listings/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();

  // Filters live in the URL, so a filtered view can be shared and survives a refresh.
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const city = first(raw.city) || null;
  const verifiedOnly = first(raw.verified) === "1";
  const lat = Number(first(raw.lat));
  const lng = Number(first(raw.lng));
  const near = first(raw.lat) && first(raw.lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  const wanted = SORTS.some((s) => s.id === first(raw.sort)) ? (first(raw.sort) as Sort) : "newest";
  const sort: Sort = wanted === "distance" && !near ? "newest" : wanted;
  const page = Math.max(1, Number.parseInt(first(raw.page) ?? "1", 10) || 1);

  const query = new URLSearchParams({ category, sort, page: String(page), limit: String(PAGE_SIZE) });
  if (city) query.set("city", city);
  if (verifiedOnly) query.set("verifiedOnly", "true");
  if (near) {
    query.set("lat", String(near.lat));
    query.set("lng", String(near.lng));
    query.set("radiusKm", "25");
  }

  const [allCategories, results] = await Promise.all([api<CategoryInfo[]>("/categories"), api<Page<Listing>>(`/listings?${query}`)]);
  const info = allCategories.find((c) => c.key === category);

  return (
    <CategoryView
      category={category}
      liveCount={info?.liveCount ?? 0}
      cities={info?.cities ?? []}
      filters={{ city, verifiedOnly, sort, near }}
      results={results}
    />
  );
}
