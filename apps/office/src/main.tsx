import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { createBrowserRouter, RouterProvider } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import AppErrorBoundary from "./components/AppErrorBoundary.tsx";
import { localeFromBrowser } from "./i18n/locales.ts";
import { MESSAGES } from "./i18n/messages.ts";
import { createQueryClient } from "./lib/query-client.ts";
import { routes } from "./routes.tsx";

import "./index.css";

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);
const locale = localeFromBrowser();
const messages = MESSAGES[locale];
// index.html says "en"; screen readers and spell check go by this attribute.
document.documentElement.lang = locale;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <IntlProvider locale={locale} messages={messages}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </IntlProvider>
    </AppErrorBoundary>
  </StrictMode>,
);
