import { describe, expect, it } from "vitest";
import { fromAcceptLanguage, isLocale, translate } from "./messages";
import { photoSrcSet, thumbOf } from "../photos";

describe("translate", () => {
  it("fills placeholders, and falls back to English for a missing key", () => {
    expect(translate("fr", "search.noResults", { q: "vélo" })).toBe("Aucun résultat pour « vélo »");
    expect(translate("sw", "nav.home")).toBe("Nyumbani");
    expect(translate("en", "menu.accountOf", { initials: "AO" })).toBe("AO, account menu");
  });

  it("picks the first browser language we have", () => {
    expect(fromAcceptLanguage("sw-KE,sw;q=0.9,en;q=0.8")).toBe("sw");
    expect(fromAcceptLanguage("de-DE,fr;q=0.8")).toBe("fr");
    expect(fromAcceptLanguage("de-DE")).toBe("en");
    expect(fromAcceptLanguage(null)).toBe("en");
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("xx")).toBe(false);
  });
});

describe("photo URLs", () => {
  const photo = "/uploads/0b7d6a3e-1c2f-4a5b-9c8d-7e6f5a4b3c2d.webp";
  it("derives the 480px thumbnail for resized uploads only", () => {
    expect(thumbOf(photo)).toBe("/uploads/0b7d6a3e-1c2f-4a5b-9c8d-7e6f5a4b3c2d-480.webp");
    expect(photoSrcSet(photo)).toContain("480w");
    // Older uploads have no thumbnail; anything else is left alone.
    expect(thumbOf("/uploads/0b7d6a3e-1c2f-4a5b-9c8d-7e6f5a4b3c2d.jpg")).toBe("/uploads/0b7d6a3e-1c2f-4a5b-9c8d-7e6f5a4b3c2d.jpg");
    expect(thumbOf("blob:http://localhost/abc")).toBe("blob:http://localhost/abc");
  });
});
