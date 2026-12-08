import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import AppErrorBoundary from "./components/AppErrorBoundary.tsx";
import Providers from "./components/Providers.tsx";
import { localeFromBrowser } from "./i18n/locales.ts";
import { createQueryClient } from "./lib/query-client.ts";
import { routes } from "./routes.tsx";

import "./index.css";

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);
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
