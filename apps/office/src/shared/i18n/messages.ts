import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import type { AppLocale } from "./locales";

/**
 * Both languages are bundled: they are small, and switching needs no extra
 * request. Split them into lazy imports if they ever grow large.
 *
 * `satisfies` also checks that German has every key English has, like
 * messages.check.ts in apps/web: a missing key fails `pnpm typecheck` instead
 * of showing up as a raw key like "home.title" in the UI.
 */
export const MESSAGES = { en, de } satisfies Record<AppLocale, typeof en>;
