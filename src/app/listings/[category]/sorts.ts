// Shared by the server page (to validate ?sort=) and the client view (the sort menu).
// It lives outside the "use client" file because the server needs the real array.

import type { MessageKey } from "@/lib/i18n/messages";

export type Sort = "newest" | "price-asc" | "price-desc" | "trust" | "distance";

// Labels are translation keys (lib/i18n/dict/browse.ts).
export const SORTS: { id: Sort; label: MessageKey }[] = [
  { id: "newest", label: "sort.newest" },
  { id: "price-asc", label: "sort.price-asc" },
  { id: "price-desc", label: "sort.price-desc" },
  { id: "trust", label: "sort.trust" },
  // Only offered (and accepted) while "Near me" is on.
  { id: "distance", label: "sort.distance" },
];
