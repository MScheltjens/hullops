# HullOps Web

The frontend of [HullOps](../../README.md), built with Next.js 16 (App Router), React 19, Tailwind CSS v4 and next-intl.

> **Status:** login, the order overview and details (status updates, comments, team), creating orders, vessels, weekly planning with the crew plan, user management and photos on status updates, in English and German (see the [roadmap](../../README.md#roadmap)).

## Development

The web app needs the [API](../api/README.md) running (on port 4000 by default).

```bash
cp .env.example .env.local   # optional: only needed if the API isn't on localhost:4000
pnpm dev                     # http://localhost:3000
pnpm build                   # production build
pnpm typecheck               # types, including translation completeness
pnpm lint                    # ESLint
pnpm format                  # Prettier (pnpm format:check only checks)
pnpm test                    # unit tests (Vitest)
pnpm test:e2e                # browser tests (Playwright), see Testing
```

Log in with a demo user from the API seed, e.g. `lena.hoffmann@hullops.example` (German) or `tom.dejong@hullops.example` (English); the password is `hullops-dev`.

| Variable  | Default                         | Description                               |
| --------- | ------------------------------- | ----------------------------------------- |
| `API_URL` | `http://localhost:4000/graphql` | The GraphQL API. Only used on the server. |

## How it works

### Login and sessions

- **Login** is a Server Action ([`src/app/login/actions.ts`](src/app/login/actions.ts)). It calls the API's `login` mutation and stores the token in an **httpOnly cookie**: the browser sends it automatically, but JavaScript in the page can't read it, so an injected script can't steal it.
- **[`src/proxy.ts`](src/proxy.ts)** (Next.js 16's name for middleware) sends visitors without a session cookie to `/login`. It only checks that the cookie exists.
- **[`src/shared/server/dal.ts`](src/shared/server/dal.ts)**, the data access layer, does the real check: `getCurrentUser()` asks the API who the token belongs to, at most once per request. Pages call `requireUser()`, and API requests go through `apiAsUser()`. An expired or invalid session leads back to the login page.

This split follows the Next.js authentication guide: a cheap optimistic check in the proxy, and real authorization in the DAL.

### Data

Pages are Server Components that fetch from the API on the server ([`src/shared/server/api.ts`](src/shared/server/api.ts)), with the user's token. The browser never sees the token or talks to the API directly. Nothing is cached, because data is per user and changes constantly.

**Queries are typed from the API's schema** through [`@hullops/graphql`](../../packages/graphql/README.md):

```ts
const VESSELS = graphql(`
  query {
    vessels {
      id
      name
      teamLead {
        id
        name
      }
    }
  }
`);
const { vessels } = await apiAsUser(VESSELS); // typed, no hand-written interface
```

`apiAsUser` requires variables only when the query has required ones. `pnpm typecheck` runs `gql.tada check`, which fails on a query that no longer matches the schema; the editor shows the same while you type. Enum codes (`ServiceType`, `Role`, …) and the input limits (`ORDER_LIMITS.title` for `maxLength`) come from the same package. Lists in a meaningful order, such as `STATUS_FLOW`, use `inDisplayOrder()`, so a value the API adds fails typecheck until it has a place here.

**Form input:** a Server Action turns its form into the mutation's input with a builder in `src/features/<domain>/*-input.ts`. Builders read the form through `readForm()` ([`src/shared/form-data.ts`](src/shared/form-data.ts)), which checks the shape (required fields present, codes known, numbers numeric) and returns either the schema's input type or the fields that failed. Business rules (a valid IMO number, start before due date) stay in the API, which reports them all at once.

**Photos are the exception:** the browser uploads them straight to object storage, with signed URLs it gets from the API through a Server Action (`requestPhotoUploads`), and the status update then sends only their keys. Photos are checked against the API's limits (`PHOTO_LIMITS`) and scaled down to JPEGs of at most 2000 px in the browser first ([`src/features/orders/photos.ts`](src/features/orders/photos.ts), [`src/features/orders/photo-upload.ts`](src/features/orders/photo-upload.ts)), so they don't travel through this server on slow yard connections. The bucket needs a CORS rule for that (see [DEPLOYMENT.md](../../DEPLOYMENT.md)).

Filters on the order overview live in the URL (`/orders?status=PLANNED&overdue=true`), so filtered views can be bookmarked and shared.

### Look and feel

Colours, the font (Geist, loaded by `next/font` in `src/app/layout.tsx`), dark mode and `buttonClass()`/`inputClass()` come from [`@hullops/ui`](../../packages/ui/README.md), shared with `apps/office` ([ADR 0006](../../docs/adr/0006-shared-design-tokens.md)).

- **Tokens, not colours:** `bg-surface text-ink border-line`, `text-ink-muted`, `bg-accent`. `pnpm lint` fails on a palette class such as `text-zinc-600` or `bg-white`.
- **Dark mode follows the system** and is in the tokens, so there are no `dark:` classes.
- **Tap targets stay 44px** (the theme's default `--spacing-control`), for workers on a phone.

### Languages

The app is in **English** (default) and **German**, via [next-intl](https://next-intl.dev):

- **The language comes from the user,** not the URL: it's the user's `locale` setting in the API, which they change with the EN/DE switch in the header. Before login, the browser's preferred language is used. See [`src/i18n/request.ts`](src/i18n/request.ts).
- **Translations** are in [`messages/en.json`](messages/en.json) and [`messages/de.json`](messages/de.json). The labels of the API's enums (roles, statuses, service types, protection kinds, materials) are not: they come from [`@hullops/vocabulary`](../../packages/vocabulary/README.md) as the `enums` namespace (`t("enums.orderStatus.IN_PROGRESS")`), so they are the same words as in `apps/office`. Shipyard terms belong in the clients, not in the API.
- **Keys are type-checked:** a key that doesn't exist, such as a misspelled `t("orders.titel")` instead of `t("orders.title")`, is a compile error, and [`messages.check.ts`](src/shared/i18n/messages.check.ts) fails the build if German is missing a key that English has.
- **Dates** are formatted per language in the `Europe/Berlin` time zone.

## Testing

- **Unit tests** (`src/**/*.spec.ts`, Vitest) test pure logic such as the photo checks.
- **Browser tests** ([`e2e/`](e2e/), Playwright, `*.e2e.ts`) run the real app. [`playwright.config.ts`](playwright.config.ts) (on [`@hullops/playwright-config`](../../configs/playwright-config/README.md), shared with `apps/office`) starts the API on port 4100 and a production build of this app on 3100, against their own `hullops_e2e` database, which `pnpm --filter api prepare:browser-db` resets to the demo seed before every run. Your dev servers can keep running.
  - Install the browser once: `pnpm exec playwright install chromium`.
  - A setup project logs in as project lead, team lead and worker and saves each session; a test starts logged in with `test.use({ storageState: authFile("projectLead") })` ([`e2e/auth.ts`](e2e/auth.ts)).
  - The tests use a mobile Chromium, because the app is mostly used on phones. Add `--headed` to watch, and open the report of a failed run with `pnpm exec playwright show-report`.

## Structure

```
apps/web/
├── e2e/                   browser tests (Playwright)
├── messages/              translations (en, de)
└── src/
    ├── proxy.ts           redirect to /login without a session cookie
    ├── features/          logic by domain: orders, staffing, users, session, vessels
    ├── shared/            what several domains use: ui/, i18n/, server/ (API client, data access layer), helpers
    ├── styles/            globals.css
    └── app/
        ├── layout.tsx     root layout: language, translations provider
        ├── login/         login page, form and Server Actions
        └── (app)/         pages that need login, with the shared header
            ├── _shell/    the header's language and logout menu (a private folder, not a route)
            ├── orders/    order overview, details with status updates and photos, new order
            ├── vessels/   vessels
            ├── planning/  weekly staffing and crew plan
            ├── access-tokens/  AI assistants: personal access tokens for MCP
            └── admin/     user management
```

Each route folder holds its page and what only that page uses (forms, Server Actions, small components). A route with more than a few components keeps them in its own `_components/` (`planning/`, `orders/[id]/`), and `page.tsx`, `actions.ts` and `loading.tsx` stay at its top; `features/<domain>/` holds logic used by several routes or worth testing on its own (the `*-input.ts` builders, `order-status.ts`, `StatusBadge`), with its tests next to it. `shared/` holds what several domains or none use (`user-roles`, `service-types`, `crew`, `week`, `dates`, `form-data`, `ui/`, `i18n/`, `server/`). The dependency rule (`app` → `features` → `shared`) is [ADR 0010](../../docs/adr/0010-web-feature-folders.md), checked by `pnpm lint`.

Conventions, the same as in `apps/api` and `apps/office` (`pnpm lint` checks the first three):

- File names in kebab-case (`order-form.tsx`).
- Named exports only, except where Next.js or next-intl find a file by name and read its default export (`page.tsx`, `layout.tsx`, `error.tsx`, `shared/i18n/request.ts`, …; the list is in `eslint.config.mjs`).
- No import cycles.
- `@/` for imports from another folder, `./` within a folder; no barrel `index.ts` files.

## Next.js 16

This version has breaking changes compared with older Next.js releases. Before writing Next.js code, read [`AGENTS.md`](AGENTS.md) and the docs bundled in `node_modules/next/dist/docs/`.
