import { useEffect, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import { useCachedSessionUser } from "@/features/session/session";
import { localeFromUser, type AppLocale } from "@/shared/i18n/locales";
import { MESSAGES } from "@/shared/i18n/messages";

type ProvidersProps = {
  /** Passed in, not created here, so each test can start with an empty cache. */
  queryClient: QueryClient;
  /** The language without a session: the browser's in the app. */
  fallbackLocale: AppLocale;
  children: ReactNode;
};

/**
 * Every context the pages need, in one place: the query cache and
 * translations. main.tsx wraps the router in it, and tests wrap what they
 * render in it, so a test runs with the same providers as the app.
 *
 * Not in here, on purpose:
 * - AppErrorBoundary: the last resort when one of these providers itself
 *   fails, so it has to sit outside them (see main.tsx).
 * - The router: RouterProvider is what gets rendered inside, not a wrapper,
 *   and tests swap it for a memory router.
 */
export function Providers({
  queryClient,
  fallbackLocale,
  children,
}: ProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionIntlProvider fallbackLocale={fallbackLocale}>
        {children}
      </SessionIntlProvider>
    </QueryClientProvider>
  );
}

/**
 * Dates (the order's due date) are shown in the viewer's own time zone. Said
 * explicitly: without it use-intl falls back to the environment and logs a
 * warning, because a server render could then differ from the browser's.
 */
const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Translations in the logged-in user's language (User.locale), or in the
 * fallback language without a session.
 *
 * It reads `me` from the cache and never fetches it; the session loader and
 * the login page put it there. So the language follows the session by
 * itself: German right after a German user logs in, the browser's language
 * again once logout or an expired session clears the cache.
 */
function SessionIntlProvider({
  fallbackLocale,
  children,
}: {
  fallbackLocale: AppLocale;
  children: ReactNode;
}) {
  const user = useCachedSessionUser();
  const locale = user ? localeFromUser(user.locale) : fallbackLocale;

  // index.html says "en"; screen readers and spell check go by this attribute.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <IntlProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone={TIME_ZONE}
    >
      {children}
    </IntlProvider>
  );
}
