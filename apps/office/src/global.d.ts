import type en from "../messages/en.json";
import type { AppLocale } from "./shared/i18n/locales";

// Types use-intl's hooks: t('home.title') is checked against the English
// messages, and a typo in a key is a compile error.
declare module "use-intl" {
  interface AppConfig {
    Locale: AppLocale;
    Messages: typeof en;
  }
}
