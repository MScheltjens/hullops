import type { ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { IntlProvider } from "use-intl";
import type { AppLocale } from "@/i18n/locales";
import { MESSAGES } from "@/i18n/messages";

type ProvidersProps = {
  /** Passed in, not created here, so each test can start with an empty cache. */
  queryClient: QueryClient;
  locale: AppLocale;
  children: ReactNode;
};

/**
 * Every context the pages need, in one place: translations and the query
 * cache. main.tsx wraps the router in it, and tests wrap what they render in
 * it, so a test runs with the same providers as the app.
 *
 * Not in here, on purpose:
 * - AppErrorBoundary: the last resort when one of these providers itself
 *   fails, so it has to sit outside them (see main.tsx).
 * - The router: RouterProvider is what gets rendered inside, not a wrapper,
 *   and tests swap it for a memory router.
 */
export default function Providers({
  queryClient,
  locale,
  children,
}: ProvidersProps) {
  return (
    <IntlProvider locale={locale} messages={MESSAGES[locale]}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
}
