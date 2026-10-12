import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

type Ctx = Parameters<typeof GET>[1];
const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) }) as unknown as Ctx;
const upstream = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", upstream);
afterEach(() => upstream.mockReset());

const PHOTO = "0b7d6a3e-1c2f-4a5b-9c8d-7e6f5a4b3c2d.jpg";

describe("/uploads", () => {
  it("serves photos so they can never run as a page", async () => {
    upstream.mockResolvedValue(new Response("jpeg-bytes", { headers: { "content-type": "image/jpeg" } }));
    const res = await GET(new Request(`http://sokoni.test/uploads/${PHOTO}`), ctx(PHOTO));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toContain("sandbox");
    expect(String(upstream.mock.calls[0][0])).toBe(`http://localhost:4000/uploads/${PHOTO}`);
  });

  it("only knows uploaded photo names: no PDFs, no paths, no guesses", async () => {
    for (const path of [["0b7d6a3e-1c2f-4a5b-9c8d-7e6f5a4b3c2d.pdf"], [".."], ["..", ".env"], ["a", PHOTO], ["photo.jpg"]]) {
      const res = await GET(new Request("http://sokoni.test/uploads/x"), ctx(...path));
      expect(res.status, path.join("/")).toBe(404);
    }
    expect(upstream).not.toHaveBeenCalled();
  });
});
