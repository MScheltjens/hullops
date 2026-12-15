import { screen, waitFor } from "@testing-library/react";
import type { QueryClient } from "@tanstack/react-query";
import type { RouteObject } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { meQuery } from "@/features/session/session";
import { server } from "@/test/msw";
import { emptyOrderList } from "@/test/orders";
import { renderApp } from "@/test/render-app";
import { loggedInAs, loggedOut, projectLead } from "@/test/session";
import { createRoutes } from "./routes";

// The real table with one extra page under the page error boundary, which
// throws while rendering.
function routesWithCrashingPage(queryClient: QueryClient): RouteObject[] {
  const Crash = () => {
    throw new Error("boom");
  };
  const routes = createRoutes(queryClient);
  const root = routes.find((route) => route.path === "/");
  const [pages] = root?.children ?? [];
  // Narrows the types: index routes can't have children.
  if (!root || root.index || !pages || pages.index) {
    throw new Error("routes.tsx no longer has the expected shape");
  }
  const crash: RouteObject = { path: "crash", element: <Crash /> };
  return routes.map((route) =>
    route === root
      ? {
          ...root,
          children: [
            { ...pages, children: [...(pages.children ?? []), crash] },
          ],
        }
      : route,
  );
}

describe("routes", () => {
  afterEach(() => vi.restoreAllMocks());

  it("goes from / to the order table", async () => {
    server.use(loggedInAs(), ...emptyOrderList());
    const { router } = renderApp("/");
    expect(
      await screen.findByRole("heading", { name: "Orders" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/orders");
  });

  it("shows the not-found page for an unknown URL", async () => {
    server.use(loggedInAs());
    renderApp("/does-not-exist");
    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("shows the error page, with the header, when a page crashes", async () => {
    // React and React Router log the caught error; keep the test output clean.
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    server.use(loggedInAs());

    renderApp("/crash", { routes: routesWithCrashingPage });

    expect(
      await screen.findByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByText("HullOps Office")).toBeInTheDocument();
  });
});

describe("roles", () => {
  it.each(["PROJECT_LEAD", "ADMIN"] as const)(
    "shows the app to a %s, with their name in the header",
    async (role) => {
      server.use(loggedInAs({ ...projectLead, role }), ...emptyOrderList());
      renderApp("/");

      expect(
        await screen.findByRole("heading", { name: "Orders" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Lena Hoffmann")).toBeInTheDocument();
    },
  );

  it.each(["WORKER", "TEAM_LEAD", "HR"] as const)(
    "points a %s to the mobile app instead of any page",
    async (role) => {
      server.use(loggedInAs({ ...projectLead, role }));
      renderApp("/does-not-exist");

      expect(
        await screen.findByRole("heading", { name: "Use the mobile app" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Page not found" }),
      ).not.toBeInTheDocument();
      // They can still log out, from the header and from the notice.
      expect(screen.getAllByRole("button", { name: "Log out" })).toHaveLength(
        2,
      );
    },
  );
});

describe("session", () => {
  it("sends a visitor without a session to the login page, remembering the page", async () => {
    server.use(loggedOut());
    const { router } = renderApp("/orders?status=DONE");

    expect(
      await screen.findByRole("heading", { name: "Log in" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toBe(
      "?next=%2Forders%3Fstatus%3DDONE",
    );
  });

  it("sends a logged-in user on from the login page to `next`", async () => {
    server.use(loggedInAs(), ...emptyOrderList());
    const { router, queryClient } = renderApp("/");
    await screen.findByRole("heading", { name: "Orders" });
    expect(queryClient.getQueryData(meQuery.queryKey)).toBeDefined();

    await router.navigate("/login?next=%2Fdoes-not-exist");

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("ignores a `next` that leaves the app", async () => {
    server.use(loggedInAs(), ...emptyOrderList());
    const { router } = renderApp("/");
    await screen.findByRole("heading", { name: "Orders" });

    await router.navigate("/login?next=https%3A%2F%2Fevil.example");

    // The start page, which goes on to the orders.
    await waitFor(() => expect(router.state.location.pathname).toBe("/orders"));
  });

  it("goes back to the login page when the session expires while the app is open", async () => {
    server.use(loggedInAs());
    const { router, queryClient } = renderApp("/does-not-exist");
    await screen.findByRole("heading", { name: "Page not found" });

    // The cookie expires; the next query the app makes is refused. Any
    // query will do; `me` is the one the app has.
    server.use(loggedOut());
    await queryClient.fetchQuery({ ...meQuery, staleTime: 0 }).catch(() => {});

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.search).toBe("?next=%2Fdoes-not-exist");
    // Nothing of the old session is left for whoever logs in next.
    expect(queryClient.getQueryData(meQuery.queryKey)).toBeUndefined();
  });
});
