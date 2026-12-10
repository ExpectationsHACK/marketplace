import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

type Ctx = Parameters<typeof GET>[1];
const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) }) as unknown as Ctx;

function request(path: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  return new NextRequest(`http://sokoni.test${path}`, {
    method: init.method ?? "GET",
    headers: { host: "sokoni.test", ...init.headers },
    body: init.body,
  });
}

const upstream = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", upstream);
afterEach(() => upstream.mockReset());

describe("the /api proxy", () => {
  it("swaps the session cookie for a bearer token and forwards the client address", async () => {
    upstream.mockResolvedValue(Response.json({ id: "u1" }));
    const res = await GET(
      request("/api/me?x=1", { headers: { cookie: "sokoni_session=tok123; other=1", "x-forwarded-for": "6.6.6.6, 203.0.113.9" } }),
      ctx("me"),
    );
    expect(res.status).toBe(200);
    const [url, init] = upstream.mock.calls[0];
    expect(String(url)).toBe("http://localhost:4000/api/me?x=1");
    const sent = new Headers(init?.headers);
    expect(sent.get("authorization")).toBe("Bearer tok123");
    expect(sent.get("x-forwarded-for")).toBe("203.0.113.9");
    expect(sent.get("cookie")).toBeNull();
  });

  it("tells the API the language picked here, over the browser's own", async () => {
    upstream.mockResolvedValue(Response.json({}));
    await GET(request("/api/listings", { headers: { cookie: "sokoni_locale=sw", "accept-language": "fr", "x-sokoni-locale": "en" } }), ctx("listings"));
    const sent = new Headers(upstream.mock.calls[0][1]?.headers);
    expect(sent.get("x-sokoni-locale")).toBe("sw");
    expect(sent.get("accept-language")).toBe("fr");
  });

  it("refuses the token-issuing route, the API docs, and odd path segments without calling the API", async () => {
    for (const path of [["auth", "otp", "verify"], ["docs"], ["docs-json"], [".."], ["me", "."], ["a\\b"]]) {
      const res = await POST(request("/api/x", { method: "POST", body: "{}" }), ctx(...path));
      expect(res.status, path.join("/")).toBe(404);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("refuses writes from other sites, including the opaque 'null' origin", async () => {
    for (const origin of ["https://evil.example", "null"]) {
      const res = await POST(request("/api/me/saved/l1", { method: "POST", headers: { origin } }), ctx("me", "saved", "l1"));
      expect(res.status, origin).toBe(403);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("drops the cookie when the API says the session is over", async () => {
    upstream.mockImplementation(async () => Response.json({ statusCode: 401 }, { status: 401 }));
    const res = await GET(request("/api/me", { headers: { cookie: "sokoni_session=expired" } }), ctx("me"));
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toMatch(/sokoni_session=;.*Expires=Thu, 01 Jan 1970/i);
  });

  it("still serves public data to a browser holding a dead session", async () => {
    // The API refuses the token, then answers the same request signed out.
    upstream.mockImplementation(async (_url, init) =>
      new Headers(init?.headers).has("authorization") ? Response.json({}, { status: 401 }) : Response.json({ items: [] }),
    );
    const res = await GET(request("/api/listings", { headers: { cookie: "sokoni_session=from-a-deleted-account" } }), ctx("listings"));
    expect(res.status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(res.headers.get("set-cookie")).toMatch(/sokoni_session=;/);
  });

  it("never sends a session with sign-in calls", async () => {
    upstream.mockResolvedValue(Response.json({ sent: true }));
    await POST(
      request("/api/auth/otp/request", { method: "POST", headers: { cookie: "sokoni_session=old" }, body: "{}" }),
      ctx("auth", "otp", "request"),
    );
    expect(new Headers(upstream.mock.calls[0][1]?.headers).has("authorization")).toBe(false);
  });

  it("answers 502, not a crash, when the API is down", async () => {
    upstream.mockRejectedValue(new TypeError("fetch failed"));
    const res = await GET(request("/api/listings"), ctx("listings"));
    expect(res.status).toBe(502);
  });
});
