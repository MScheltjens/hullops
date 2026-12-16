import type { QueryClient } from "@tanstack/react-query";
import { redirect, type RouteObject } from "react-router";
import { OrderDetailPage } from "@/features/orders/order-detail-page";
import { OrdersPage } from "@/features/orders/orders-page";
import { PlanningPage } from "@/features/planning/planning-page";
import { PLANNING_PATH } from "@/features/planning/planning-path";
import { LoginPage } from "@/features/session/login-page";
import {
  LOGIN_PATH,
  redirectIfLoggedIn,
  requireSession,
  SESSION_ROUTE_ID,
} from "@/features/session/session";
import { ORDERS_PATH } from "@/features/orders/orders-path";
import { AppFrameSkeleton } from "@/app/layout/app-frame-skeleton";
import { ErrorPage } from "@/app/errors/error-page";
import { Layout } from "@/app/layout/layout";
import { NotFoundPage } from "@/shared/ui/not-found-page";

/**
 * The route table, in React Router's data mode: only that mode has loaders
 * and error boundaries per route. A function of the query client, because
 * the session loaders read and fill its cache. main.tsx turns it into a
 * browser router; tests use createMemoryRouter with the same table.
 *
 * - `/login` is the only page without a session.
 * - Everything under `/` needs one: its loader redirects to `/login`
 *   otherwise, before anything renders. Until the loader is done, the page
 *   shows an empty screen in the app's background colour.
 *
 * Two error boundaries under `/`:
 * - The pathless route inside the layout catches a crash in any page. It
 *   renders inside <Outlet />, so the header stays and the user can navigate
 *   on.
 * - The root one catches the layout (or the session loader) failing, and
 *   then shows the same page without the header.
 *
 * `/` has no page of its own: it goes on to the order table.
 *
 * Add new pages as children of the pathless route.
 */
export function createRoutes(queryClient: QueryClient): RouteObject[] {
  return [
    {
      path: LOGIN_PATH,
      loader: redirectIfLoggedIn(queryClient),
      element: <LoginPage />,
      errorElement: <ErrorPage />,
    },
    {
      id: SESSION_ROUTE_ID,
      path: "/",
      loader: requireSession(queryClient),
      hydrateFallbackElement: <AppFrameSkeleton />,
      element: <Layout />,
      errorElement: <ErrorPage />,
      children: [
        {
          errorElement: <ErrorPage />,
          children: [
            { index: true, loader: () => redirect(ORDERS_PATH) },
            { path: ORDERS_PATH, element: <OrdersPage /> },
            { path: `${ORDERS_PATH}/:orderId`, element: <OrderDetailPage /> },
            { path: PLANNING_PATH, element: <PlanningPage /> },
            { path: "*", element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ];
}
