import { describe, expect, it } from "vitest";
import { localeFromBrowser } from "./locales";

describe("localeFromBrowser", () => {
  it("takes the first supported language, ignoring the region", () => {
    expect(localeFromBrowser(["fr-FR", "de-DE", "en"])).toBe("de");
  });

  it("falls back to English when nothing matches", () => {
    expect(localeFromBrowser(["fr", "nl"])).toBe("en");
    expect(localeFromBrowser([])).toBe("en");
  });
});
