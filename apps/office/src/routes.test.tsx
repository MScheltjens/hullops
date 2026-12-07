import { render, screen } from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  type RouteObject,
} from "react-router";
import { IntlProvider } from "use-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "./i18n/messages";
import { routes } from "./routes";

// Renders the real route table at a given URL, with the providers main.tsx
// adds (minus TanStack Query, which no page uses yet).
function renderAt(path: string, routeTable = routes) {
  const router = createMemoryRouter(routeTable, { initialEntries: [path] });
  render(
    <IntlProvider locale="en" messages={MESSAGES.en}>
      <RouterProvider router={router} />
    </IntlProvider>,
  );
}

// The real table with one extra page under the page error boundary, which
// throws while rendering.
function routesWithCrashingPage(): RouteObject[] {
  const Crash = () => {
    throw new Error("boom");
  };
  const [root] = routes;
  const [pages] = root.children ?? [];
  // Narrows the types: index routes can't have children.
  if (root.index || !pages || pages.index) {
    throw new Error("routes.tsx no longer has the expected shape");
  }
  const crash: RouteObject = { path: "crash", element: <Crash /> };
  return [
    {
      ...root,
      children: [{ ...pages, children: [...(pages.children ?? []), crash] }],
    },
  ];
}

describe("routes", () => {
  afterEach(() => vi.restoreAllMocks());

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

  it("shows the error page, with the header, when a page crashes", () => {
    // React and React Router log the caught error; keep the test output clean.
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    renderAt("/crash", routesWithCrashingPage());

    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByText("HullOps Office")).toBeInTheDocument();
  });
});
