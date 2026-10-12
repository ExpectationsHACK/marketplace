import { describe, expect, it } from "vitest";
import { clientIp, fromThisSite } from "./config";

describe("clientIp", () => {
  it("takes the hop our own edge appended, not what the client claimed", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBeUndefined();
  });
});

describe("fromThisSite", () => {
  const h = (origin?: string) => new Headers({ host: "sokoni.example", ...(origin === undefined ? {} : { origin }) });

  it("accepts our own pages and clients that send no Origin", () => {
    expect(fromThisSite(h("https://sokoni.example"))).toBe(true);
    expect(fromThisSite(h())).toBe(true);
  });

  it("refuses other sites, the opaque 'null' origin, and garbage, without throwing", () => {
    expect(fromThisSite(h("https://evil.example"))).toBe(false);
    expect(fromThisSite(h("https://sokoni.example.evil.example"))).toBe(false);
    expect(fromThisSite(h("null"))).toBe(false);
    expect(fromThisSite(h("not a url"))).toBe(false);
  });
});
