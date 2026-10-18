import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DELETE, POST } from "./route";

const upstream = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", upstream);
afterEach(() => upstream.mockReset());

/** A token whose payload expires an hour from now. */
function token() {
  const payload = Buffer.from(JSON.stringify({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  return `header.${payload}.signature`;
}

const signIn = (headers: Record<string, string> = {}) =>
  new NextRequest("http://sokoni.test/auth/session", {
    method: "POST",
    headers: { host: "sokoni.test", "content-type": "application/json", ...headers },
    body: JSON.stringify({ phone: "+234 802 314 8890", code: "123456" }),
  });

describe("/auth/session", () => {
  it("keeps the token in an httpOnly cookie that lives as long as the token, and never returns it", async () => {
    const accessToken = token();
    upstream.mockResolvedValue(Response.json({ accessToken, tokenType: "Bearer", isNewUser: false, user: { id: "u1" } }));
    const res = await POST(signIn());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ user: { id: "u1" }, isNewUser: false });
    expect(JSON.stringify(body)).not.toContain(accessToken);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`sokoni_session=${accessToken}`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    const maxAge = Number(cookie.match(/Max-Age=(\d+)/i)?.[1]);
    expect(maxAge).toBeGreaterThan(3500);
    expect(maxAge).toBeLessThanOrEqual(3600);
  });

  it("passes the API's refusal through and sets no cookie", async () => {
    upstream.mockResolvedValue(Response.json({ statusCode: 400, message: "That code is not right" }, { status: 400 }));
    const res = await POST(signIn());
    expect(res.status).toBe(400);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("refuses sign-in attempts posted from other sites", async () => {
    const res = await POST(signIn({ origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("keeps the refresh token in its own httpOnly cookie, and sends a device label", async () => {
    upstream.mockResolvedValue(Response.json({ accessToken: token(), refreshToken: "r".repeat(43), isNewUser: false, user: { id: "u1" } }));
    const res = await POST(signIn({ "user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36" }));
    const cookies = res.headers.getSetCookie();
    expect(cookies.find((c) => c.startsWith("sokoni_refresh="))).toMatch(/HttpOnly/i);
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body)).device).toBe("Chrome on Android");
  });

  it("signs out by ending the session at the API and expiring both cookies", async () => {
    upstream.mockResolvedValue(new Response(null, { status: 204 }));
    const res = await DELETE(new NextRequest("http://sokoni.test/auth/session", { method: "DELETE", headers: { cookie: "sokoni_refresh=abc" } }));
    expect(res.status).toBe(204);
    expect(String(upstream.mock.calls[0][0])).toMatch(/\/api\/auth\/logout$/);
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toEqual({ refreshToken: "abc" });
    const cookies = res.headers.getSetCookie().join("\n");
    expect(cookies).toMatch(/sokoni_session=;/);
    expect(cookies).toMatch(/sokoni_refresh=;/);
  });

  it("signs out everywhere even when the access token has expired, by refreshing first", async () => {
    const fresh = token();
    upstream
      .mockResolvedValueOnce(Response.json({ accessToken: fresh, refreshToken: "next", expiresIn: 900 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const res = await DELETE(
      new NextRequest("http://sokoni.test/auth/session?everywhere=1", { method: "DELETE", headers: { host: "sokoni.test", cookie: "sokoni_refresh=old" } }),
    );
    expect(res.status).toBe(204);
    expect(String(upstream.mock.calls[0][0])).toMatch(/\/api\/auth\/refresh$/);
    expect(String(upstream.mock.calls[1][0])).toMatch(/\/api\/auth\/logout-all$/);
    expect(new Headers(upstream.mock.calls[1][1]?.headers).get("authorization")).toBe(`Bearer ${fresh}`);
  });

  it("ends this browser's previous session when someone signs in again", async () => {
    upstream
      .mockResolvedValueOnce(Response.json({ accessToken: token(), refreshToken: "r".repeat(43), isNewUser: false, user: { id: "u1" } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const res = await POST(signIn({ cookie: "sokoni_refresh=previous-session" }));
    expect(res.status).toBe(200);
    expect(String(upstream.mock.calls[1][0])).toMatch(/\/api\/auth\/logout$/);
    expect(JSON.parse(String(upstream.mock.calls[1][1]?.body))).toEqual({ refreshToken: "previous-session" });
  });
});
