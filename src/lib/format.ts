// Display formatters shared by server and client components.

export function formatPrice(amount: number | undefined, currency: string): string {
  if (amount === undefined) return "Contact for price";
  const symbols: Record<string, string> = { NGN: "₦", KES: "KSh", GHS: "GH₵", UGX: "USh" };
  const symbol = symbols[currency] ?? currency + " ";
  return `${symbol}${amount.toLocaleString("en-US")}`;
}

export function trustLabel(score: number): { label: string; tone: "high" | "mid" | "low" } {
  if (score >= 85) return { label: "Highly trusted", tone: "high" };
  if (score >= 60) return { label: "Trusted", tone: "mid" };
  return { label: "New / building trust", tone: "low" };
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

export const CURRENCIES = [
  { code: "NGN", label: "₦ NGN" },
  { code: "GHS", label: "GH₵ GHS" },
  { code: "KES", label: "KSh KES" },
  { code: "UGX", label: "USh UGX" },
] as const;
