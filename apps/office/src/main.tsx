import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { AppErrorBoundary } from "@/app/app-error-boundary";
import { Providers } from "@/app/providers";
import { localeFromBrowser } from "@/shared/i18n/locales";
import { createQueryClient } from "@/shared/api/query-client";
import { createRoutes } from "@/app/routes";
import { redirectToLoginOnExpiry } from "@/features/session/session";

import "./index.css";

const queryClient = createQueryClient();
const router = createBrowserRouter(createRoutes(queryClient));
redirectToLoginOnExpiry(queryClient, router);
const locale = localeFromBrowser();
// index.html says "en"; screen readers and spell check go by this attribute.
document.documentElement.lang = locale;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <Providers queryClient={queryClient} locale={locale}>
        <RouterProvider router={router} />
      </Providers>
    </AppErrorBoundary>
  </StrictMode>,
);
