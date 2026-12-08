import type { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  type RouteObject,
} from "react-router";
import { Providers } from "@/app/providers";
import { createRoutes } from "@/app/routes";
import { redirectToLoginOnExpiry } from "@/features/session/session";
import { createQueryClient } from "@/shared/api/query-client";

type RenderAppOptions = {
  /** A different route table, e.g. the real one with a test page added. */
  routes?: (queryClient: QueryClient) => RouteObject[];
};

/**
 * Renders the whole app at a URL, wired as in main.tsx: the real routes and
 * loaders, the same providers, the expiry redirect, and an empty query cache.
 * A memory router instead of the browser's, so the test controls the URL.
 *
 * Returns the router (read `router.state.location` to see where the app
 * went) and the query client.
 */
export function renderApp(
  path: string,
  { routes = createRoutes }: RenderAppOptions = {},
) {
  const queryClient = createQueryClient();
  const router = createMemoryRouter(routes(queryClient), {
    initialEntries: [path],
  });
  redirectToLoginOnExpiry(queryClient, router);
  render(
    <Providers queryClient={queryClient} fallbackLocale="en">
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, queryClient };
}
