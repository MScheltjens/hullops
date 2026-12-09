import type { AppLocale } from "./shared/i18n/locales";
import type { AppMessages } from "./shared/i18n/messages";

// Types use-intl's hooks: t('home.title') is checked against the English
// messages, and a typo in a key is a compile error.
declare module "use-intl" {
  interface AppConfig {
    Locale: AppLocale;
    Messages: AppMessages;
  }
}
