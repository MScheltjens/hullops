import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { IntlProvider } from "use-intl";
import { localeFromBrowser } from "./i18n/locales.ts";
import { MESSAGES } from "./i18n/messages.ts";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "./index.css";

const queryClient = new QueryClient();
const locale = localeFromBrowser();
const messages = MESSAGES[locale];
// index.html says "en"; screen readers and spell check go by this attribute.
document.documentElement.lang = locale;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <IntlProvider locale={locale} messages={messages}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </IntlProvider>
  </StrictMode>,
);
