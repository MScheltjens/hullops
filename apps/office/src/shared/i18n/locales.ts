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
 * setting (User.locale) wins (#92).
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
