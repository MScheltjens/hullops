import { describe, expect, it } from "vitest";
import { localeFromBrowser, localeFromUser } from "./locales";

describe("localeFromBrowser", () => {
  it("takes the first supported language, ignoring the region", () => {
    expect(localeFromBrowser(["fr-FR", "de-DE", "en"])).toBe("de");
  });

  it("falls back to English when nothing matches", () => {
    expect(localeFromBrowser(["fr", "nl"])).toBe("en");
    expect(localeFromBrowser([])).toBe("en");
  });
});

describe("localeFromUser", () => {
  it("maps the API's codes to the app's", () => {
    expect(localeFromUser("EN")).toBe("en");
    expect(localeFromUser("DE")).toBe("de");
  });
});
