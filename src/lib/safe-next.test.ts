import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-site paths, query and hash", () => {
    expect(safeNext("/dashboard")).toBe("/dashboard");
    expect(safeNext("/messages?with=u4&listing=l12")).toBe("/messages?with=u4&listing=l12");
    expect(safeNext(["/saved", "/other"])).toBe("/saved");
  });

  it("refuses anything that would leave the site", () => {
    for (const evil of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example", // browsers drop tabs: "//evil.example"
      "/\n/evil.example",
      "/\r\n/evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      " /dashboard",
    ]) {
      expect(safeNext(evil), JSON.stringify(evil)).toBe("/");
    }
  });

  it("falls back home for empty values and for sign-in itself", () => {
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext("")).toBe("/");
    expect(safeNext("/signin?next=/signin")).toBe("/");
  });
});
