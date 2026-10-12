import { API_URL } from "@/lib/api/config";

// Uploaded photos live on the API server (/uploads/<uuid>.<ext>). Serving them
// through this origin keeps image URLs relative, so records never embed a host.

// Public uploads are photos with UUID names (and each one's -480 thumbnail); documents (and PDFs) are never public.
const SAFE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(-480)?\.(jpg|png|webp)$/;

export async function GET(_request: Request, ctx: RouteContext<"/uploads/[...path]">) {
  const { path } = await ctx.params;
  if (path.length !== 1 || !SAFE_NAME.test(path[0])) return new Response(null, { status: 404 });

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/uploads/${path[0]}`, { cache: "no-store" });
  } catch {
    return new Response(null, { status: 502 });
  }
  if (!upstream.ok) return new Response(null, { status: upstream.status === 404 ? 404 : 502 });

  return new Response(upstream.body, {
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "application/octet-stream",
      // File names are random and never reused, so a copy can be kept forever.
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      // Opened directly, a photo is just a photo: nothing in it can run.
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
