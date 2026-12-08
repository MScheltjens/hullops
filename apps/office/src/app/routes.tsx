import type { RouteObject } from "react-router";
import { Layout } from "./layout";
import { ErrorPage } from "./error-page";
import { HomePage } from "@/features/home/home-page";
import { NotFoundPage } from "./not-found-page";

/**
 * The route table, in React Router's data mode: only that mode has error
 * boundaries per route. main.tsx turns it into a browser router; tests use
 * createMemoryRouter with the same table.
 *
 * Two error boundaries:
 * - The pathless route inside the layout catches a crash in any page. It
 *   renders inside <Outlet />, so the header stays and the user can navigate
 *   on.
 * - The root one catches the layout itself failing, and then shows the
 *   same page without the header.
 *
 * Add new pages as children of the pathless route.
 */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      {
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
