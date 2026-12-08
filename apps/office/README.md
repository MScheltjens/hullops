# HullOps Office

The desktop app for project leads in [HullOps](../../README.md): orders and the weekly crew plan on a big screen. A single-page app built with React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query and use-intl. The plan is in [`docs/office-app-plan.md`](../../docs/office-app-plan.md).

> **Status:** scaffold (#90): an app shell with a placeholder page, a not-found and an error page (#101), in English and German, and a typed GraphQL client (#91). Login follows in #92.

## Development

The office app calls the [API](../api/README.md), which has to run on port 4000 (or see `API_PROXY_TARGET` below).

```bash
pnpm dev             # http://localhost:5173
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

The browser only ever talks to the app's own origin. In development, Vite's `server.proxy` ([`vite.config.ts`](vite.config.ts)) forwards `/graphql` to the API; in production a rewrite on the host does the same. So the API needs no CORS rule for this app, and the session cookie the API will set (#92) is first-party. Why: [ADR 0003](../../docs/adr/0003-auth-for-browser-clients.md).

### Environment variables reach the browser

Unlike the Next.js app, this app has no server: everything in the bundle is public. Vite only puts variables prefixed with `VITE_` into the bundle (`import.meta.env.VITE_…`), so **never put a secret in a `VITE_` variable**. Settings only the dev server needs, such as `API_PROXY_TARGET`, have no prefix.

### Structure

Folders by feature, not by kind of file ([ADR 0005](../../docs/adr/0005-office-feature-folders.md)):

```
src/
  main.tsx            entry: creates the query client and the router, renders
  app/                wiring: providers, routes, layout and header, error pages
  features/<name>/    one folder per feature: pages, queries, helpers, tests
  shared/             api/ (request, ApiError, query client), i18n/, ui/
  test/               test setup
```

- **Dependencies run one way: `app` → `features` → `shared`.** A feature uses its own files and `shared/`, never another feature; `shared/` uses nothing from the app. `pnpm lint` fails on an import that breaks this, and on import cycles.
- **Names:** kebab-case files (`login-page.tsx`), named exports only, `@/` between folders and `./` within one, no barrel files (`index.ts`). The linter checks the first two.

### Providers and routes

[`src/main.tsx`](src/main.tsx) wraps the router in [`Providers`](src/app/providers.tsx): `IntlProvider` (translations) and `QueryClientProvider` (TanStack Query, for data from the API). Tests render with the same `Providers` and their own empty query client. The routes are one table in [`src/app/routes.tsx`](src/app/routes.tsx), in React Router's data mode; [`Layout`](src/app/layout.tsx) draws the header around every page.

### Queries are checked against the schema

Queries are written with `graphql()` from [`@hullops/graphql`](../../packages/graphql/README.md), the contract shared with `apps/web` ([ADR 0004](../../docs/adr/0004-shared-graphql-contract.md)). Their results and variables are typed from the API's schema, so there are no hand-written result types and no codegen step of this app's own.

Two things check them:

- **In the editor**, the `gql.tada/ts-plugin` gives autocomplete and red underlines inside `graphql()` calls. It is configured in [`tsconfig.app.json`](tsconfig.app.json), not `tsconfig.json`: here `tsconfig.json` only lists the project references, and `tsconfig.app.json` is the one that compiles `src/`.
- **In `pnpm typecheck`** (and so in CI), `gql.tada check --tsconfig tsconfig.app.json` runs after `tsc -b`. Both are needed: `tsc` ignores editor plugins, so a query asking for a field the schema doesn't have still compiles. `gql.tada check` fails on it.

When the API's schema changes, regenerate the package (`pnpm --filter @hullops/graphql generate`) and run `pnpm typecheck` here to find the office queries it breaks.

### Talking to the API

[`src/shared/api/api.ts`](src/shared/api/api.ts) has one function, `request`, which sends a `graphql()` document through [graphql-request](https://github.com/graffle-js/graffle) and returns its typed result. Pages call it inside TanStack Query:

```tsx
const ME = graphql(`
  query {
    me {
      name
    }
  }
`);

const { data } = useQuery({ queryKey: ["me"], queryFn: () => request(ME) });
```

Variables are required only when the query has a required one, as with `apiAsUser` in `apps/web`. There is no token in this code: the session will be an httpOnly cookie that the browser sends by itself (#92).

Why graphql-request and not Apollo or urql: TanStack Query already caches, so the client only has to send a request. Its one catch is that it needs an absolute URL, so `api.ts` builds `/graphql` on `window.location.origin`.

### API errors

Every failed request throws an [`ApiError`](src/shared/api/api-error.ts) with a `code` the app reacts to. The message is the API's, in English, for developers; pages show their own translated text per code.

| `code`            | When                                                                                             | The app                               |
| ----------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `UNAUTHENTICATED` | No valid session                                                                                 | goes to the login page (#92)          |
| `FORBIDDEN`       | This role may not do this                                                                        | shows that it's not allowed           |
| `BAD_REQUEST`     | The input broke a rule; each rule is in `validationErrors`                                       | shows the rules next to the form      |
| `UNKNOWN`         | Network down, a non-GraphQL response (e.g. a 502 from the proxy), or a code the app doesn't know | shows the error page with "Try again" |

The codes are one list, `API_ERROR_CODES`, from which the `ApiErrorCode` type is derived: a misspelled code doesn't compile, and the list checks codes from the API at runtime. The API only sends the first three of its own; `INTERNAL_SERVER_ERROR` and anything else becomes `UNKNOWN`.

Only `UNKNOWN` errors can go away by themselves, so queries retry only those, twice ([`src/shared/api/query-client.ts`](src/shared/api/query-client.ts)). Mutations never retry: a write that may already have reached the API must not happen twice.

### Errors

A crash should never leave a blank white page. There are three layers:

| Fails                             | Caught by                                                          | Shows                                                                        |
| --------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| A page                            | the pathless route in `app/routes.tsx`                             | [`ErrorPage`](src/app/error-page.tsx) inside the layout, so the header stays |
| The layout                        | the root route                                                     | the same `ErrorPage`, without the header                                     |
| A provider, or `ErrorPage` itself | [`AppErrorBoundary`](src/app/app-error-boundary.tsx) in `main.tsx` | a fixed English/German message, as translations may be what failed           |

"Try again" reloads the page, which resets the router and the query cache and picks up a new deploy. The error itself is only shown in development. This is why the app uses data mode (`createBrowserRouter`): `<BrowserRouter>` has no error boundaries.

### Languages

English (default) and German, via [use-intl](https://next-intl.dev/docs/environments/core-library), the core of the next-intl used in `apps/web`:

- **Translations** are in [`messages/en.json`](messages/en.json) and [`messages/de.json`](messages/de.json).
- **The language** comes from the browser for now ([`src/shared/i18n/locales.ts`](src/shared/i18n/locales.ts)); after login the user's `locale` setting will win (#92).
- **Keys are type-checked** ([`src/global.d.ts`](src/global.d.ts)): a misspelled key is a compile error, and [`src/shared/i18n/messages.ts`](src/shared/i18n/messages.ts) fails `pnpm typecheck` when German misses a key.

## Testing

Tests are `src/**/*.test.{ts,tsx}` and run in jsdom with Testing Library ([`src/test/setup.ts`](src/test/setup.ts)). Vitest runs without globals, so import `describe`, `it` and `expect` from `vitest`.
