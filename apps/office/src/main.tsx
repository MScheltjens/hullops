import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { AppErrorBoundary } from "@/app/errors/app-error-boundary";
import { Providers } from "@/app/providers";
import { localeFromBrowser } from "@/shared/i18n/locales";
import { createQueryClient } from "@/shared/api/query-client";
import { createRoutes } from "@/app/routes";
import { redirectToLoginOnExpiry } from "@/features/session/session";

import "./styles/index.css";

const queryClient = createQueryClient();
const router = createBrowserRouter(createRoutes(queryClient));
redirectToLoginOnExpiry(queryClient, router);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <Providers queryClient={queryClient} fallbackLocale={localeFromBrowser()}>
        <RouterProvider router={router} />
      </Providers>
    </AppErrorBoundary>
  </StrictMode>,
);
