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

  it("signs out by expiring the cookie", async () => {
    const res = await DELETE();
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toMatch(/sokoni_session=;/);
  });
});
