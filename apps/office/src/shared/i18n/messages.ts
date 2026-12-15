import { VOCABULARY, type Vocabulary } from "@hullops/vocabulary/vocabulary";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import type { AppLocale } from "./locales";

/**
 * Both languages are bundled: they are small, and switching needs no extra
 * request. Split them into lazy imports if they ever grow large.
 *
 * `satisfies` also checks that German has every key English has, like
 * messages.check.ts in apps/web: a missing key fails `pnpm typecheck` instead
 * of showing up as a raw key like "login.title" in the UI.
 */
export const MESSAGES = {
  en: { ...en, enums: VOCABULARY.en },
  de: { ...de, enums: VOCABULARY.de },
} satisfies Record<AppLocale, AppMessages>;

/**
 * The app's own texts, plus `enums`: the labels of the API's enums from the
 * shared vocabulary (docs/adr/0007-shared-vocabulary.md), the same words as
 * in apps/web. `t("enums.orderStatus.IN_PROGRESS")`.
 */
export type AppMessages = typeof en & { enums: Vocabulary };
