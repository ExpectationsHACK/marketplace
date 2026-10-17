import type { Category } from "./types";

// Listing categories and their display metadata. The API returns the same
// labels plus live counts (GET /categories); this copy exists so every card
// and header can render without a request. `color` is the category's
// Browse-tile and page-header color.
export const categoryMeta: Record<Category, { label: string; blurb: string; color: string }> = {
  FOR_SALE: { label: "For Sale", blurb: "Electronics, vehicles, furniture & more", color: "#e13300" },
  HOUSING: { label: "Housing", blurb: "Rentals, shortlets & land", color: "#1e3264" },
  JOBS: { label: "Jobs", blurb: "Full-time, part-time & hiring posts", color: "#8400e7" },
  SERVICES: { label: "Services", blurb: "Book trusted local professionals", color: "#27856a" },
  GIGS: { label: "Gigs", blurb: "One-off tasks & quick errands", color: "#dc148c" },
  COMMUNITY: { label: "Community", blurb: "Free stuff, events & announcements", color: "#477d95" },
};

export const categories = Object.keys(categoryMeta) as Category[];

export function isCategory(value: string): value is Category {
  return value in categoryMeta;
}

/** Fallback suggestions for "What do you sell?", used only when GET /categories/shops can't be reached. */
export const SHOP_CATEGORIES = [
  "Fashion & Fabric",
  "Beauty & Wellness",
  "Sneakers & Streetwear",
  "Electronics",
  "Food & Groceries",
  "Home & Living",
];
