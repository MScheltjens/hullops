import type { Locale } from "@hullops/graphql";

/**
 * The languages the office app is translated into, the same as apps/web.
 * English is the default.
 */
export const LOCALES = ["en", "de"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "en";

const isAppLocale = (value: string): value is AppLocale =>
  (LOCALES as readonly string[]).includes(value);

/**
 * Picks the first supported language from the browser's preferences, e.g.
 * ["de-DE", "en"] → "de". Used before login; after login the user's own
 * setting (User.locale) wins.
 */
export function localeFromBrowser(
  languages: readonly string[] = navigator.languages,
): AppLocale {
  for (const tag of languages) {
    const language = tag.split("-")[0].toLowerCase();
    if (isAppLocale(language)) return language;
  }
  return DEFAULT_LOCALE;
}

/**
 * The app locale for the API's User.locale, which uses upper-case codes.
 * A Record, so a language the API adds fails typecheck here.
 */
const FROM_USER_LOCALE = { EN: "en", DE: "de" } as const satisfies Record<
  Locale,
  AppLocale
>;

export function localeFromUser(locale: Locale): AppLocale {
  return FROM_USER_LOCALE[locale];
}
