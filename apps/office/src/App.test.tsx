import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { IntlProvider } from "use-intl";
import { describe, expect, it } from "vitest";
import App from "./App";
import { MESSAGES } from "./i18n/messages";

// Renders the app at a given URL, with the providers main.tsx adds (minus
// TanStack Query, which no page uses yet).
function renderAt(path: string) {
  render(
    <IntlProvider locale="en" messages={MESSAGES.en}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe("App", () => {
  it("shows the home page at /", () => {
    renderAt("/");
    expect(
      screen.getByRole("heading", { name: "Planning" }),
    ).toBeInTheDocument();
  });

  it("shows the not-found page for an unknown URL", () => {
    renderAt("/does-not-exist");
    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });
});
