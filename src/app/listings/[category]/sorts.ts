// Shared by the server page (to validate ?sort=) and the client view (the sort menu).
// It lives outside the "use client" file because the server needs the real array.

export type Sort = "newest" | "price-asc" | "price-desc" | "trust" | "distance";

export const SORTS: { id: Sort; label: string }[] = [
  { id: "newest", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "trust", label: "Most trusted seller" },
  // Only offered (and accepted) while "Near me" is on.
  { id: "distance", label: "Nearest first" },
];
