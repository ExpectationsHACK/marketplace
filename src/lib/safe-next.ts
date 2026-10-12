// Where to send someone after signing in. `next` comes from the URL, so an
// attacker controls it: it must stay on this site. String checks alone miss
// tricks like "/\t/evil.example" (browsers drop tabs and newlines, leaving
// "//evil.example", another site), so parse it the way a browser would.

const ORIGIN = "https://sokoni.invalid";

export function safeNext(value: string | string[] | undefined | null): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith("/")) return "/";
  let url: URL;
  try {
    url = new URL(raw, ORIGIN);
  } catch {
    return "/";
  }
  if (url.origin !== ORIGIN) return "/";
  const path = `${url.pathname}${url.search}${url.hash}`;
  // Never back to sign-in itself (a loop), and only plain paths.
  if (url.pathname === "/signin" || !path.startsWith("/") || path.startsWith("//")) return "/";
  return path;
}
