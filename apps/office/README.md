# HullOps Office

The desktop app for project leads in [HullOps](../../README.md): orders and the weekly crew plan on a big screen. A single-page app built with React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query and use-intl. The plan is in [`docs/office-app-plan.md`](../../docs/office-app-plan.md).

> **Status:** scaffold only (#90): an app shell with a placeholder page, in English and German. Login follows in #92.

## Development

The office app calls the [API](../api/README.md), which has to run on port 4000 (or see `API_PROXY_TARGET` below).

```bash
pnpm dev             # http://localhost:5173
pnpm build           # type-check and production build into dist/
pnpm typecheck       # types, including translation completeness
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

### Providers

[`src/main.tsx`](src/main.tsx) wraps the app in `IntlProvider` (translations), `QueryClientProvider` (TanStack Query, for data from the API) and `BrowserRouter`. Routes and the layout are in [`src/App.tsx`](src/App.tsx); each page is its own file in [`src/pages/`](src/pages), shared UI goes in [`src/components/`](src/components).

### Languages

English (default) and German, via [use-intl](https://next-intl.dev/docs/environments/core-library), the core of the next-intl used in `apps/web`:

- **Translations** are in [`messages/en.json`](messages/en.json) and [`messages/de.json`](messages/de.json).
- **The language** comes from the browser for now ([`src/i18n/locales.ts`](src/i18n/locales.ts)); after login the user's `locale` setting will win (#92).
- **Keys are type-checked** ([`src/global.d.ts`](src/global.d.ts)): a misspelled key is a compile error, and [`src/i18n/messages.ts`](src/i18n/messages.ts) fails `pnpm typecheck` when German misses a key.

## Testing

Tests are `src/**/*.test.{ts,tsx}` and run in jsdom with Testing Library ([`src/test/setup.ts`](src/test/setup.ts)). Vitest runs without globals, so import `describe`, `it` and `expect` from `vitest`.
