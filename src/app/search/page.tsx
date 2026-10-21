import type { CategoryInfo, Page, SearchResult, SearchType, Storefront } from "@/lib/types";
import { api } from "@/lib/api/server";
import { SearchView } from "./search-view";

export async function generateMetadata({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const query = Array.isArray(q) ? q[0] : q;
  return { title: query ? `Search: ${query}` : "Search" };
}

const TYPES: SearchType[] = ["all", "listings", "products", "shops", "sellers"];

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  // Repeated params arrive as arrays; take the first rather than crash.
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = first(params.q).trim();
  const rawType = first(params.type) as SearchType;
  const type = TYPES.includes(rawType) ? rawType : "all";

  // Nothing typed yet: the Browse-all grid and the shops shelf.
  if (!q && type === "all") {
    const [categories, shops] = await Promise.all([api<CategoryInfo[]>("/categories"), api<Page<Storefront>>("/storefronts?limit=20")]);
    return <SearchView q="" type="all" browse={{ categories, shops: shops.items }} />;
  }

  const result = await api<SearchResult>(`/search?${new URLSearchParams({ q, type })}`);
  return <SearchView q={q} type={type} result={result} />;
}
