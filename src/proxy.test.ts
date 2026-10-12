import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const upstream = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", upstream);
afterEach(() => upstream.mockReset());

function token(secondsLeft: number) {
  const payload = Buffer.from(JSON.stringify({ sub: "u1", exp: Math.floor(Date.now() / 1000) + secondsLeft })).toString("base64url");
  return `header.${payload}.signature`;
}

const visit = (cookie: string) => new NextRequest("http://sokoni.test/dashboard", { headers: { cookie } });

describe("proxy (session refresh)", () => {
  it("leaves signed-out visitors and fresh tokens alone", async () => {
    await proxy(visit(""));
    await proxy(visit(`sokoni_session=${token(600)}; sokoni_refresh=r`));
    expect(upstream).not.toHaveBeenCalled();
  });

  it("refreshes a token about to expire, for this request and the next", async () => {
    const fresh = token(900);
    upstream.mockResolvedValue(Response.json({ accessToken: fresh, refreshToken: "next-refresh", expiresIn: 900 }));
    const res = await proxy(visit(`sokoni_session=${token(30)}; sokoni_refresh=old-refresh`));
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toEqual({ refreshToken: "old-refresh" });
    const cookies = res.headers.getSetCookie().join("\n");
    expect(cookies).toContain(`sokoni_session=${fresh}`);
    expect(cookies).toContain("sokoni_refresh=next-refresh");
    // The page rendering now sees the new token.
    expect(res.headers.get("x-middleware-request-cookie") ?? res.headers.get("x-middleware-override-headers")).toBeTruthy();
  });

  it("signs out when the API refuses the refresh token, but not when the API is unreachable", async () => {
    upstream.mockResolvedValue(Response.json({ statusCode: 401 }, { status: 401 }));
    const refused = await proxy(visit("sokoni_refresh=revoked"));
    expect(refused.headers.getSetCookie().join("\n")).toMatch(/sokoni_refresh=;/);

    upstream.mockRejectedValue(new Error("ECONNREFUSED"));
    const down = await proxy(visit("sokoni_refresh=fine"));
    expect(down.headers.getSetCookie()).toEqual([]);
  });
});
