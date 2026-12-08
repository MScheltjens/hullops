import { graphql, type ResultOf, type Role } from "@hullops/graphql";
import { useCallback, useSyncExternalStore } from "react";
import {
  queryOptions,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  redirect,
  useRouteLoaderData,
  type DataRouter,
  type LoaderFunctionArgs,
} from "react-router";
import { request } from "@/shared/api/api";
import { ApiError } from "@/shared/api/api-error";

/**
 * The cookie session (docs/adr/0003-auth-for-browser-clients.md). The app
 * never sees the cookie; it knows who is logged in only by asking the API.
 * That one answer, `me`, is the single source of truth: it is in the query
 * cache while there is a session, and the cache is cleared when there isn't.
 */

export const ME = graphql(`
  query Me {
    me {
      id
      name
      role
      locale
    }
  }
`);

export type SessionUser = ResultOf<typeof ME>["me"];

/**
 * Asks for the same fields as `ME`, so the answer can go straight into the
 * cache as `me` and the session loader needs no second request.
 */
export const START_SESSION = graphql(`
  mutation StartSession($input: LoginInput!) {
    startSession(input: $input) {
      user {
        id
        name
        role
        locale
      }
    }
  }
`);

export const END_SESSION = graphql(`
  mutation EndSession {
    endSession
  }
`);

export const meQuery = queryOptions({
  queryKey: ["session", "me"],
  queryFn: () => request(ME),
});

/**
 * Which roles the office app is for. The others have the mobile web app;
 * they get a message pointing there instead of this app. UX only: the API
 * checks every request by itself.
 *
 * A Record rather than a list, so a role the API adds fails typecheck here
 * until someone decides whether it belongs in the office app.
 * HR can't read orders or the crew plan (not in the API's WORK_ROLES), so it
 * joins once the office app has pages for HR.
 */
const USES_OFFICE_APP = {
  ADMIN: true,
  PROJECT_LEAD: true,
  TEAM_LEAD: false,
  WORKER: false,
  HR: false,
} as const satisfies Record<Role, boolean>;

export function usesOfficeApp(role: Role): boolean {
  return USES_OFFICE_APP[role];
}

export const LOGIN_PATH = "/login";

/** The id of the route whose loader is requireSession (app/routes.tsx). */
export const SESSION_ROUTE_ID = "session";

/**
 * The logged-in user, for any component under the session route. Read from
 * the route's loader data rather than the query cache: the cache is cleared
 * when the session ends, and the header must not lose its user (or fetch a
 * new one) in the moment before the app is on the login page.
 */
export function useSessionUser(): SessionUser {
  const data =
    useRouteLoaderData<ReturnType<typeof requireSession>>(SESSION_ROUTE_ID);
  if (!data)
    throw new Error("useSessionUser is used outside the session route");
  return data.me;
}

/**
 * The user in the query cache, or undefined without a session. Never
 * fetches. For what sits above the router (the language), where there is no
 * loader data.
 *
 * It listens to the cache itself rather than using useQuery: a useQuery
 * observer stays attached to the query object that queryClient.clear()
 * removes, so it would keep the old user after logout and miss the new one
 * that the login page puts in.
 */
export function useCachedSessionUser(): SessionUser | undefined {
  const queryClient = useQueryClient();
  const subscribe = useCallback(
    (onChange: () => void) => queryClient.getQueryCache().subscribe(onChange),
    [queryClient],
  );
  const data = useSyncExternalStore(subscribe, () =>
    queryClient.getQueryData(meQuery.queryKey),
  );
  return data?.me;
}

/**
 * The login page, remembering where the user was (`/login?next=…`), so they
 * land there again after logging in. From the start page, just `/login`.
 */
export function loginPath(from: string): string {
  if (from === "/" || from.startsWith(LOGIN_PATH)) return LOGIN_PATH;
  return `${LOGIN_PATH}?${new URLSearchParams({ next: from })}`;
}

/**
 * Where to go after login. `next` comes from the URL, so anyone can put
 * anything in it: only a path inside this app is followed, anything else
 * goes to the start page. Otherwise a link like
 * `/login?next=https://evil.example` would send a user who just logged in to
 * another site (an open redirect). `//evil.example` and `/\evil.example` are
 * caught too: browsers read both as another host.
 */
export function safeNextPath(next: string | null): string {
  if (!next?.startsWith("/")) return "/";
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith(LOGIN_PATH)) return "/";
  return next;
}

function isUnauthenticated(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}

/**
 * Loader for the routes that need a session: loads `me` (from the cache when
 * it is there) or redirects to the login page. A loader rather than a check
 * in a component, so the app never renders, not even for a moment, without
 * a session. Returns the user, but pages read it with `useQuery(meQuery)`.
 */
export function requireSession(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    try {
      return await queryClient.ensureQueryData(meQuery);
    } catch (error) {
      if (!isUnauthenticated(error)) throw error;
      const url = new URL(request.url);
      throw redirect(loginPath(url.pathname + url.search));
    }
  };
}

/**
 * Loader for the login page: someone with a session goes on to `next`.
 * Only the cache is checked, never the API: asking the API here would fail
 * without a session and fire the expiry redirect below while already on the
 * way to the login page.
 */
export function redirectIfLoggedIn(queryClient: QueryClient) {
  return ({ request }: LoaderFunctionArgs) => {
    if (queryClient.getQueryData(meQuery.queryKey)) {
      const next = new URL(request.url).searchParams.get("next");
      throw redirect(safeNextPath(next));
    }
    return null;
  };
}

/**
 * When the session expires while the app is open, the next query that fails
 * with UNAUTHENTICATED sends the user to the login page, with `next` set to
 * where they were. Returns the function that stops listening.
 *
 * Only queries, not mutations: a wrong password in the login form is an
 * UNAUTHENTICATED mutation too, and the form shows it itself.
 *
 * The cache is cleared first, so nothing of this session is shown after the
 * next login, which may be someone else's. Nothing happens on the login page
 * itself, so this can't redirect in a loop.
 */
export function redirectToLoginOnExpiry(
  queryClient: QueryClient,
  router: DataRouter,
): () => void {
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return;
    if (!isUnauthenticated(event.action.error)) return;

    // During a navigation, where the user is going counts, not where they were.
    const { location, navigation } = router.state;
    const current = navigation.location ?? location;
    if (current.pathname === LOGIN_PATH) return;

    queryClient.clear();
    void router.navigate(loginPath(current.pathname + current.search));
  });
}
