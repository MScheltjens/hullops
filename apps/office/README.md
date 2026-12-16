# HullOps Office

The desktop app for project leads in [HullOps](../../README.md): orders and the weekly crew plan on a big screen. A single-page app built with React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query and use-intl. The plan is in [`docs/office-app-plan.md`](../../docs/office-app-plan.md).

> **Status:** login and logout with a cookie session (#92), an app shell with a not-found and an error page (#101), in English and German, a typed GraphQL client (#91), the order table with filters, sorting and paging (#94), the order detail (#95), and the weekly planning board (#96).

## Development

The office app calls the [API](../api/README.md), which has to run on port 4000 (or see `API_PROXY_TARGET` below).

```bash
pnpm dev             # http://localhost:3001
pnpm build           # type-check and production build into dist/
pnpm typecheck       # types, translation completeness, and GraphQL queries against the API schema
pnpm lint            # oxlint --type-aware
pnpm format          # Prettier (pnpm format:check only checks)
pnpm test            # component and unit tests (Vitest + Testing Library)
```

| Variable           | Default                 | Description                                                                                    |
| ------------------ | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `API_PROXY_TARGET` | `http://localhost:4000` | Where the dev server forwards `/graphql`. Read by `vite.config.ts` (Node), not by the browser. |

## How it works

### One origin, no CORS

The browser only ever talks to the app's own origin. In development, Vite's `server.proxy` ([`vite.config.ts`](vite.config.ts)) forwards `/graphql` to the API; in production a rewrite on Vercel does the same ([`vercel.json`](vercel.json), [`DEPLOYMENT.md`](../../DEPLOYMENT.md#5-office)). So the API needs no CORS rule for this app, and the session cookie the API sets is first-party. Why: [ADR 0003](../../docs/adr/0003-auth-for-browser-clients.md).

### Session and login

The session is an httpOnly cookie that only the API reads and writes ([ADR 0003](../../docs/adr/0003-auth-for-browser-clients.md)). The app can't see it, so it knows who is logged in only from the answer to `me`. Everything about it is in [`src/features/session/`](src/features/session); the flow as a diagram is in [`docs/flows.md`](../../docs/flows.md#the-office-app).

- **Every page needs a session.** The loader of the `/` route (`requireSession`) loads `me`, from the cache when it is there, before anything renders. Without a session it redirects to `/login?next=<the page>`. `/login` is the only page without one.
- **Login** (`startSession`) puts the cookie in place; the user it returns goes into the cache as `me`, so the loader needs no second request. Then the app goes to `next`, but only if it is a path inside the app (`safeNextPath`), so a link can't use the login page to send someone to another site.
- **An expired session** shows up as the next query failing with `UNAUTHENTICATED`. `redirectToLoginOnExpiry` (wired up in `main.tsx`) then empties the cache and goes to the login page, remembering the page. Mutations don't trigger it: a wrong password is `UNAUTHENTICATED` too, and the form shows it.
- **Logout** (`endSession`) asks the API to delete the cookie, then empties the cache. If the API can't be reached, the user stays logged in and is told so: the cookie would still be there.
- **The cache is emptied at every change of user**, so nothing of one user is shown to the next on the same computer.
- **Roles:** the app is for project leads and admins (`usesOfficeApp`). Other roles see a pointer to the mobile web app, with a logout button. UX only; the API checks every request by itself.
- **Reading the user:** components under the session route use `useSessionUser()`, which reads the route's loader data. The language provider above the router uses `useCachedSessionUser()`, which follows the cache directly. Not `useQuery`: its observer stays on the query object that `queryClient.clear()` removes, and would keep the old user.

### The order table

`/orders` (the start page: `/` goes on to it) lists the orders in [`src/features/orders/`](src/features/orders). Filters (vessel, status, service type, overdue), sorting and the page are in the URL, so a view can be shared and survives a reload: `/orders?status=IN_PROGRESS&overdue=true&sort=DUE_DATE&dir=ASC&page=2`.

- **The URL is the state.** `order-list-params.ts` reads it (`parseOrderListParams`) and writes it (`toSearchParams`); a value that isn't valid (an unknown status, `page=-3`) counts as not set, so it never reaches the API. Only what differs from the default is written.
- **A change to a filter or the sorting goes back to page 1** (`withChange`): page 4 of the old list means nothing in the new one.
- **Sorting:** a click on a column header sorts ascending, then descending, then back to the API's own order (open orders first, soonest due date first). Only the columns `OrderSortField` has (vessel, status, due date) can be sorted.
- **One request per page:** `orders` and `ordersCount` go in one document (`OrderRows`) with the same filters, 25 rows a page (`PAGE_SIZE`). While the next page loads, the old rows stay (`keepPreviousData`), so the table doesn't flash. The vessel filter's options are a separate query; if it fails, the other filters still work.
- **Labels** come from `enums.*` (shared vocabulary) and `messages/`, dates in the user's own time zone.

### The order detail

`/orders/:orderId` (the order table's titles link to it) shows one order: its fields and the details of its service type (cleaning or protection), the team, the status history with photos, and the comments, with a form to add one (`addOrderComment`). One query, `OrderDetail`, loads all of it. The API answers `null` for an order that doesn't exist and for one the user may not see, and the page shows the same "not found" screen for both. Photos are plain `<img>` because their signed URLs expire after a few minutes. Posting status updates and uploading photos stay in the mobile app.

### The planning board

`/planning` is the weekly crew plan of [`src/features/planning/`](src/features/planning): a column per vessel and one for the workers who are on none ("Unplanned"). The week is in the URL (`/planning?week=2026-12-21`; any date in a week gives its Monday, a missing or invalid value gives next week) and the buttons go to the previous and next week.

- **Drag and drop** with `@dnd-kit/core` (mouse, touch and keyboard sensors; screen reader texts are translated). Every card also has a "Move to" list that does the same move, so a keyboard or screen reader user doesn't have to steer across the board in small steps, and tests can reach it.
- **The API is used as it is:** `crewPlan`, `vessels` and `users(role: WORKER)` in one query (`PlanningBoard`), then `planCrewMembers` (this also moves a worker who is planned elsewhere: one vessel per worker per week) and `unplanCrewMember`.
- **Optimistic update with rollback** (`use-move-worker.ts`): the card moves at once; if the API refuses, the old plan comes back and a message says why (by error code). After every move the week is fetched again, so the board shows what the API holds. Moves run one after the other (`scope`), so two quick drags reach the API in order.
- **No live updates.** The board is fetched again when the window gets focus (TanStack Query's default); two project leads planning at once see each other's changes then, or after their next move.
- **Week helpers** (`week.ts`) are a copy of the web app's, in UTC like the API; a feature may not import from another app.
- **Not covered by tests:** the pointer drag itself (jsdom has no layout, so dnd-kit can't measure the columns). The moves are tested through the "Move to" list, which calls the same function the drop does.

### Environment variables reach the browser

Unlike the Next.js app, this app has no server: everything in the bundle is public. Vite only puts variables prefixed with `VITE_` into the bundle (`import.meta.env.VITE_…`), so **never put a secret in a `VITE_` variable**. Settings only the dev server needs, such as `API_PROXY_TARGET`, have no prefix.

### Structure

Folders by feature, not by kind of file ([ADR 0005](../../docs/adr/0005-office-feature-folders.md)):

```
src/
  main.tsx            entry: creates the query client and the router, renders
  app/                wiring: providers, routes, layout/ (frame, header), errors/
  features/<name>/    one folder per feature: pages, queries, helpers, tests
  shared/             api/ (request, ApiError, query client), i18n/, ui/
  styles/             index.css
  test/               test setup
```

The web app has the same base ([ADR 0010](../../docs/adr/0010-web-feature-folders.md)); the header sits in `app/layout/` because it joins several features, which a feature may not do.

- **Dependencies run one way: `app` → `features` → `shared`.** A feature uses its own files and `shared/`, never another feature; `shared/` uses nothing from the app. `pnpm lint` fails on an import that breaks this, and on import cycles.
- **Names:** kebab-case files (`login-page.tsx`), named exports only, `@/` between folders and `./` within one, no barrel files (`index.ts`). The linter checks the first two.

### Providers and routes

[`src/main.tsx`](src/main.tsx) creates the query client and the router and wraps the router in [`Providers`](src/app/providers.tsx): `QueryClientProvider` (TanStack Query, for data from the API) and `IntlProvider` (translations, in the user's language). Tests render with the same `Providers` and their own empty query client. The routes are one table, `createRoutes(queryClient)` in [`src/app/routes.tsx`](src/app/routes.tsx), in React Router's data mode: a function of the query client, because the session loaders read and fill its cache. [`Layout`](src/app/layout/layout.tsx) draws the header around every page.

### Queries are checked against the schema

Queries are written with `graphql()` from [`@hullops/graphql`](../../packages/graphql/README.md), the contract shared with `apps/web` ([ADR 0004](../../docs/adr/0004-shared-graphql-contract.md)). Their results and variables are typed from the API's schema, so there are no hand-written result types and no codegen step of this app's own.

Two things check them:

- **In the editor**, the `gql.tada/ts-plugin` gives autocomplete and red underlines inside `graphql()` calls. It is configured in [`tsconfig.app.json`](tsconfig.app.json), not `tsconfig.json`: here `tsconfig.json` only lists the project references, and `tsconfig.app.json` is the one that compiles `src/`.
- **In `pnpm typecheck`** (and so in CI), `gql.tada check --tsconfig tsconfig.app.json` runs after `tsc -b`. Both are needed: `tsc` ignores editor plugins, so a query asking for a field the schema doesn't have still compiles. `gql.tada check` fails on it.

When the API's schema changes, regenerate the package (`pnpm --filter @hullops/graphql generate`) and run `pnpm typecheck` here to find the office queries it breaks.

### Talking to the API

[`src/shared/api/api.ts`](src/shared/api/api.ts) has one function, `request`, which sends a `graphql()` document through [graphql-request](https://github.com/graffle-js/graffle) and returns its typed result. Pages call it inside TanStack Query:

```tsx
const VESSELS = graphql(`
  query Vessels {
    vessels {
      id
      name
    }
  }
`);

const { data } = useQuery({
  queryKey: ["vessels"],
  queryFn: () => request(VESSELS),
});
```

Variables are required only when the query has a required one, as with `apiAsUser` in `apps/web`. There is no token in this code: the session is an httpOnly cookie that the browser sends by itself (see [Session and login](#session-and-login)).

Why graphql-request and not Apollo or urql: TanStack Query already caches, so the client only has to send a request. Its one catch is that it needs an absolute URL, so `api.ts` builds `/graphql` on `window.location.origin`.

### API errors

Every failed request throws an [`ApiError`](src/shared/api/api-error.ts) with a `code` the app reacts to. The message is the API's, in English, for developers; pages show their own translated text per code.

| `code`                          | When                                                                                             | The app                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `UNAUTHENTICATED`               | No valid session                                                                                 | goes to the login page                                |
| `FORBIDDEN`                     | This role may not do this                                                                        | shows that it's not allowed                           |
| `BAD_REQUEST`, `BAD_USER_INPUT` | The input broke a rule; each rule is in `validationErrors`                                       | shows the rules next to the form                      |
| `NOT_FOUND`, `CONFLICT`         | It doesn't exist; it would clash with existing data                                              | left to the page that asked (none does yet; no retry) |
| `INTERNAL_SERVER_ERROR`         | Something unexpected in the API                                                                  | shows the error page with "Try again"                 |
| `UNKNOWN`                       | Network down, a non-GraphQL response (e.g. a 502 from the proxy), or a code outside the contract | shows the error page with "Try again"                 |

All but `UNKNOWN` are the API's codes, from the contract in [`@hullops/graphql`](../../packages/graphql/README.md) (`ApiErrorCode`); `UNKNOWN` is this app's own. `ErrorCode` is their union, so a misspelled code doesn't compile, and `isApiErrorCode()` checks a code from a response at runtime.

Only `UNKNOWN` and `INTERNAL_SERVER_ERROR` can go away by themselves, so queries retry only those, twice ([`src/shared/api/query-client.ts`](src/shared/api/query-client.ts)). Mutations never retry: a write that may already have reached the API must not happen twice.

### Errors

A crash should never leave a blank white page. There are three layers:

| Fails                             | Caught by                                                                 | Shows                                                                               |
| --------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A page                            | the pathless route in `app/routes.tsx`                                    | [`ErrorPage`](src/app/errors/error-page.tsx) inside the layout, so the header stays |
| The layout                        | the root route                                                            | the same `ErrorPage`, without the header                                            |
| A provider, or `ErrorPage` itself | [`AppErrorBoundary`](src/app/errors/app-error-boundary.tsx) in `main.tsx` | a fixed English/German message, as translations may be what failed                  |

"Try again" reloads the page, which resets the router and the query cache and picks up a new deploy. The error itself is only shown in development. This is why the app uses data mode (`createBrowserRouter`): `<BrowserRouter>` has no error boundaries.

### Look and feel

The colours, the font (Geist), dark mode and the basic components (`Button`, `TextField`, `Alert`, `StatusScreen`) come from [`@hullops/ui`](../../packages/ui/README.md), shared with `apps/web` ([ADR 0006](../../docs/adr/0006-shared-design-tokens.md)).

- **Tokens, not colours:** `bg-surface text-ink border-line`, `text-ink-muted`, `bg-accent`. `pnpm lint` fails on a palette class such as `text-slate-600` or `bg-white`.
- **Dark mode follows the system** and is in the tokens, so there are no `dark:` classes.
- **Denser than the phone app:** [`src/styles/index.css`](src/styles/index.css) sets buttons and inputs to 36px (`--spacing-control`) instead of the 44px tap targets of `apps/web`.

### Languages

English (default) and German, via [use-intl](https://next-intl.dev/docs/environments/core-library), the core of the next-intl used in `apps/web`:

- **Translations** are in [`messages/en.json`](messages/en.json) and [`messages/de.json`](messages/de.json). The labels of the API's enums come from [`@hullops/vocabulary`](../../packages/vocabulary/README.md) as the `enums` namespace (`t("enums.orderStatus.IN_PROGRESS")`), the same words as in `apps/web`.
- **The language** is the user's own setting (`User.locale`) while logged in, and the browser's before that ([`src/shared/i18n/locales.ts`](src/shared/i18n/locales.ts), [`src/app/providers.tsx`](src/app/providers.tsx)). It switches right after login and back after logout.
- **Keys are type-checked** ([`src/global.d.ts`](src/global.d.ts)): a misspelled key is a compile error, and [`src/shared/i18n/messages.ts`](src/shared/i18n/messages.ts) fails `pnpm typecheck` when German misses a key.

## Testing

Tests are `src/**/*.test.{ts,tsx}` and run in jsdom with Testing Library, set up by [`@hullops/vitest-config`](../../configs/vitest-config/README.md); [`src/test/setup.ts`](src/test/setup.ts) adds this app's MSW server. Vitest runs without globals, so import `describe`, `it` and `expect` from `vitest`.

**Browser tests** ([`e2e/`](e2e/), Playwright, `*.e2e.ts`, `pnpm test:e2e`) run the real thing: [`playwright.config.ts`](playwright.config.ts) starts the API on port 4200 against its own `hullops_office_e2e` database (reset to the demo seed every run) and this app's production build through `vite preview` on 4174, whose `/graphql` proxy stands in for the Vercel rewrite. They use a desktop Chromium and log in through the real form as seed users (`SEED_USERS` from [`@hullops/playwright-config`](../../configs/playwright-config/README.md)). They cover the session (`session.e2e.ts`: a project lead logs in, works in German, reloads and logs out; a worker is pointed to the mobile app) and the project lead's happy path (`planning.e2e.ts`): filter the orders by vessel, open one, then drag a worker to another vessel on the planning board with the mouse and check that it survives a reload; a second test uses the card's "Move to" list. The tests change the plan, and the database is reset only before a run, so each puts the plan back and they run in order. `login.ts` is the shared login step (a test file may not import another test file). Each new feature extends the happy path with its own step.

The API is mocked with [Mock Service Worker](https://mswjs.io) ([`src/test/msw.ts`](src/test/msw.ts)). It intercepts the app's own fetch calls, so `request()`, graphql-request and the error mapping run as in the app; only the API's answer is made up. A request no test mocked fails the test.

```tsx
server.use(
  loggedInAs({ ...projectLead, role: "WORKER" }), // answers `me`
  api.mutation(START_SESSION, () => apiErrorResponse("UNAUTHENTICATED")),
);
const { router, queryClient } = renderApp("/orders");
expect(
  await screen.findByRole("heading", { name: "Use the mobile app" }),
).toBeInTheDocument();
```

- `api.query(DOCUMENT, …)` / `api.mutation(DOCUMENT, …)` take the `graphql()` document itself, which types the mocked answer. MSW finds the operation by its name, so documents need one (`query Me { … }`).
- `apiErrorResponse(code)` answers like the API's error format.
- `loggedInAs(user)` and `loggedOut()` ([`src/test/session.ts`](src/test/session.ts)) answer `me`.
- `renderApp(path)` ([`src/test/render-app.tsx`](src/test/render-app.tsx)) renders the whole app as `main.tsx` does: the real routes and loaders, the providers, the expiry redirect, a fresh query cache, with English as the browser's language. It returns the router, to check where the app went.
