# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

HullOps is a planning tool for subcontractors working on shipyards. It's a portfolio project, so prefer clear, well-structured code over clever shortcuts, and explain non-obvious decisions.

**Domain:**
- Two service types: **cleaning** and **protection**. Protection can run at the same time as cleaning.
- Protection kinds: **enclosure** (e.g. wooden boxes around machines), **covering**, **floor protection**, **coating**.
- Materials: OSB standard, OSB fire-resistant, Proplex 3mm, Proplex HD, glass fiber fabric (used against fire and welding sparks).
- Languages: the app will be in English (default) and German; it is mainly used in Germany. Keep the API language-neutral: enum values are codes, and user-facing labels (e.g. German shipyard terms like "Schweißschutzdecke") belong in the frontend translations, not in the backend.

## Stack

pnpm 12 monorepo (`apps/*`, `packages/*` for code the apps import, `configs/*` for shared tool settings), Node 24, TypeScript 6.0.3 pinned in every workspace. Not 7 yet: TypeScript 7 (the Go port) has no JavaScript API, which gql.tada (`gql.tada check`, the editor plugin), Next.js's type check and ts-jest need. Upgrade all workspaces together once those support it.

- `apps/api`: NestJS (CommonJS), GraphQL, Prisma 7, PostgreSQL (via the root `docker-compose.yml`)
- `apps/office`: React 19 + Vite SPA for project leads (React Router, TanStack Query, Tailwind CSS v4, use-intl, Vitest). Plan: `docs/office-app-plan.md`.
- `packages/graphql` (`@hullops/graphql`): the API contract for the clients: gql.tada documents, enums and input limits from `apps/api/src/schema.gql`. Decision: `docs/adr/0004-shared-graphql-contract.md`.
- `configs/tsconfig` (`@hullops/tsconfig`): `base.json` (strictness) and a preset per kind of workspace: `react.json` (office, ui, vitest-config), `next.json` (web), `library.json` (graphql, vocabulary), `nest.json` (api). A workspace extends one preset and keeps only its own relative paths, `types` and plugins. A new option goes into `base.json` if it holds everywhere, into a preset if it holds for that kind of workspace.
- `packages/ui` (`@hullops/ui`): the shared look: semantic colour tokens in a Tailwind v4 theme (`theme.css`, light and dark) and framework-neutral components (`Button`/`buttonClass`, `TextField`, `Alert`, `StatusScreen`, `Skeleton`). Decision: `docs/adr/0006-shared-design-tokens.md`.
- `packages/vocabulary` (`@hullops/vocabulary`): the EN/DE labels of the API's enums (role, serviceType, orderStatus, protectionKind, material), merged into each app's messages as `enums`. Decision: `docs/adr/0007-shared-vocabulary.md`.
- `configs/playwright-config` (`@hullops/playwright-config`): what the apps' browser tests share (own seeded database, the API as web server, run settings, seed users).
- `configs/vitest-config` (`@hullops/vitest-config`): the React test preset (jsdom, jest-dom matchers, cleanup) for office and ui, merged with `mergeConfig`; matcher types via `"types": ["@hullops/vitest-config/jest-dom"]`.
- `configs/oxlint-config` (`@hullops/oxlint-config`): `base.json` with the shared lint rules, and `node.json` and `react.json` built on it; every oxlint workspace extends exactly one (`"extends": ["./node_modules/@hullops/oxlint-config/react.json"]`) and adds only its own exceptions and folder rules. Web uses ESLint for the Next.js rules and enables the same convention rules there.
- `apps/web`: Next.js 16 App Router, TypeScript, Tailwind CSS v4. This Next.js version has breaking changes compared with older ones, so read `apps/web/AGENTS.md` and the docs in `apps/web/node_modules/next/dist/docs/` before writing Next.js code.

## Workflow: issues → branch → PR

Work is planned as GitHub issues (epics with sub-issues; labels `type:*`, `area:*`, `prio:*`; one milestone per two-week sprint). When asked to work on an issue:

1. Read it first: `gh issue view <n> --comments`. If it is an epic, work on one sub-issue at a time.
2. Propose a short plan and wait for approval before writing code. Flag acceptance criteria that are unclear or conflict with the code.
3. Branch from `main` as `<type>/<n>-<short-slug>` (e.g. `feat/41-photo-upload-api`, `fix/52-overdue-timezone`, `chore/…`, `docs/…`).
4. Commit in small steps with Conventional Commits (`feat(api): …`, `fix(web): …`, `test: …`) and reference the issue (`Refs #41`).
5. Update the docs in the same PR, for every change: the READMEs (root, `apps/api`, `apps/web`), this file, `DEPLOYMENT.md` and `docs/`, wherever behaviour, setup, commands or conventions changed. If a PR changes login/auth, vessel visibility, the order status flow or the photo upload, update its diagram in `docs/flows.md`.
6. Open the PR with `.github/pull_request_template.md`, starting with `Closes #<n>`, and tick the acceptance criteria you met. Say which ones you didn't.

Don't close issues, change milestones or edit acceptance criteria yourself; ask instead.

## Rules

- Always use pnpm, never npm or yarn.
- A dependency used by more than one workspace has its version in the `catalog:` of `pnpm-workspace.yaml`; workspaces write `"catalog:"`. CI runs `pnpm peers check`, so unmet peer dependencies fail the build.
- Code, comments and enum values are in English.
- File names in kebab-case, named exports (except files a framework reads by name, e.g. Next.js's `page.tsx`), no import cycles; `pnpm lint` checks these in every app. In the API, a dot marks the Nest role (`order.model.ts`, `orders.service.ts`, `*.inputs.ts` for input types) and a hyphen joins words of a plain module (`order-rules.ts`).
- Never commit `.env` files or secrets.
- A commit that only reformats goes on its own and into `.git-blame-ignore-revs` (run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once locally).
- Change the schema only through `prisma migrate dev`. Never edit migration files.
- Write tests for new backend logic.
- No `useMemo`/`useCallback` by default. Our lists are small (25 rows per page, about ten facts per order), so recomputing is cheaper than comparing dependencies, and a stable callback only helps a child wrapped in `React.memo`, of which there are none. **Add them when a profiler shows a need**, typically: an expensive computation over many items (e.g. the crew plan with many workers per vessel and week), a `React.memo` list that re-renders on every keystroke, or a value used as a hook dependency or context value that must keep its identity. Measure with the React Profiler first and say what you measured in the PR. Details: `docs/performance.md`.
- Use Context7 for up-to-date docs on Prisma 7 and Next.js 16.

## Commands

```bash
pnpm install
docker compose up -d                    # Postgres 16 (user/pass/db: hullops) + RustFS photo storage on :9000 (console :9001)
pnpm -r lint                            # api, office: oxlint --type-aware; web: eslint
pnpm -r format                          # Prettier with its defaults in every workspace (no config file)
pnpm -r typecheck                       # api: tsc incl. tests; web: route types + tsc incl. translation completeness; office: tsc -b incl. translations
pnpm -r test
pnpm -r build
pnpm --filter api start:dev             # API on :4000 (or $PORT)
pnpm --filter web dev                   # web on :3000
pnpm --filter office dev                # office on :3001, proxies /graphql to :4000 (or $API_PROXY_TARGET)
pnpm --filter @hullops/graphql generate # after a schema change: types and enums from apps/api/src/schema.gql

# API tests use ESM Jest, so always run them through the package scripts
pnpm --filter api test -- src/app.controller.spec.ts   # single file
pnpm --filter api test -- -t "should return"           # by test name
pnpm --filter api test:e2e               # uses <db>_test (e.g. hullops_test), created and migrated automatically
pnpm --filter web test:e2e               # Playwright: API :4100 + web build :3100 on <db>_e2e, reset to the seed each run
pnpm --filter office test:e2e            # Playwright: API :4200 + office build (vite preview) :4174 on <db>_office_e2e

# Prisma (from apps/api)
pnpm exec prisma migrate dev --name <name>
pnpm exec prisma generate
pnpm exec prisma db seed                # demo data (prisma/seed-data.ts); password for all seed users: hullops-dev
```

The API's image (`apps/api/Dockerfile`) copies only `apps/api` and the workspace packages it depends on (`configs/tsconfig`, `configs/oxlint-config`): give the API a new workspace dependency, and add a `COPY` for it there. CI's `docker` job builds the image, so a missing one fails the PR.

Vercel builds web and office as two projects; each `vercel.json` skips the build when nothing it depends on changed (`scripts/vercel-ignore-build.sh`).

CI (`.github/workflows/ci.yml`) runs install → `prisma generate` → `prisma migrate deploy` → lint → test → build against a Postgres service. A separate `e2e` job runs both apps' Playwright tests inside Playwright's container image (browser preinstalled; its tag must match `@playwright/test`, which is pinned exactly in the catalog) and uploads the reports on failure.

## Prisma 7 notes

- The config file is `apps/api/prisma7.config.ts`, not the default name. It loads `DATABASE_URL` from `apps/api/.env`, so the `datasource` block in the schema has no `url`.
- The generator is `prisma-client` with output to `apps/api/src/generated/prisma` (gitignored; inside `src` so the Nest build, which compiles only `src`, includes it). Import the client from there, not from `@prisma/client`. Regenerate after cloning or after any schema change.
- Prisma 7 needs a driver adapter (e.g. `@prisma/adapter-pg`) to connect at runtime.
- Prisma agent skills are vendored in `apps/api/.claude/skills/`.

## Auth (`apps/api/src/auth/`)

- A global `AuthGuard` requires a JWT (`Authorization: Bearer …`) on every endpoint. Mark open endpoints with `@Public()`, restrict roles with `@Roles('PROJECT_LEAD')`, and get the user with `@CurrentUser()` (all in `auth-context.ts`).
- `PrismaService` omits `User.passwordHash` by default; only the login query asks for it with `omit: { passwordHash: false }`. Never add it to a GraphQL type.
- Roles: `PROJECT_LEAD`, `TEAM_LEAD`, `WORKER`, `HR`, `ADMIN`. `WORK_ROLES` (all but HR) may read the work.
- Which vessels a user sees is one rule, `visibleVesselsWhere` in `src/vessels/vessel-scope.ts`: project leads and admins all, a team lead the vessels he leads, a worker the ones he's planned on (`CrewAssignment`) this week or next. Every query that reads orders, vessels, staffing or the crew plan must filter with it; out of sight returns `null` or nothing, never a different error.
- `User.email` is a field resolver (`UsersResolver.email`, rule `canSeeEmail`): only the user themselves, admins and HR see it, everyone else gets `null`. Don't turn it back into a plain `@Field()`.
- Personal access tokens (`hop_…`, `src/auth/personal-access-token.ts`, managed in `src/access-tokens/`) are for AI clients. The guard accepts them only on endpoints marked `@AcceptPersonalAccessToken()`, which only `McpController` is; GraphQL refuses them. Never add that decorator to a resolver. Only the SHA-256 hash is stored.
- Browser clients without a server of their own (`apps/office`) follow `docs/adr/0003-auth-for-browser-clients.md`: same origin through a rewrite, the API sets an httpOnly `SameSite=Strict` cookie (`startSession`/`endSession` in `auth.resolver.ts`, attributes in `src/auth/session-cookie.ts`), and the guard reads it on GraphQL only, after the header. `startSession` never returns the token. Never put a token in browser JavaScript or `localStorage`.
- `login` and `startSession` go through `LoginRateLimiter.guard(ip, email, attempt)` (`src/auth/login-rate-limiter.ts`): per address every attempt, per email failed ones, checked before the hash; refused with `TOO_MANY_REQUESTS` (HTTP 429). The address is `req.ip`, which is only the visitor's when `TRUST_PROXY` is right (`DEPLOYMENT.md`); the web app passes it on as `X-Forwarded-For` (`lib/client-ip.ts`). A new public mutation that checks a password must use the limiter too. `test/setup-env.ts` lifts the limits for the other e2e suites; `test/login-rate-limit.e2e-spec.ts` sets small ones in `test/login-rate-limit-env.ts` (imported first, because ConfigModule reads the environment when AppModule loads).
- e2e tests log in through `test/auth-helpers.ts` (`createUserAndLogin`, `graphql(app, token)`).

## MCP (`apps/api/src/mcp/`)

- `/mcp` serves MCP over Streamable HTTP, stateless, with the SDK v2 (`@modelcontextprotocol/server`, adapted to Express with `@modelcontextprotocol/node`). Decisions and alternatives: `docs/adr/0002-mcp-transport-and-auth.md`.
- It is not `@Public()`: the global `AuthGuard` checks the bearer token (a personal access token or a login JWT) first. The controller passes the user to `createHullOpsMcpServer(user)`, which builds a server per request.
- One file per tool in `tools/` (`register<Name>Tool(server, user, service)`). Tools call the existing services, never Prisma directly; Nest injects them into `McpController`, which passes them on as `McpServices`. Set `annotations.readOnlyHint` on tools that don't write.
- `createHullOpsMcpServer` registers a tool only for the roles that may use it, with the resolvers' role lists (`WORK_ROLES`, `PLANNING_ROLES` in `auth-context.ts`).
- Answers are `jsonResult(...)` with an `outputSchema`; their shapes and builders live in `mcp-views.ts`: codes not labels, ISO dates, people as `{ id, name }` (never an email). The builders take only the fields they read, not Prisma payload types. Out of sight is `notFound(...)`, the same as unknown.
- Test tools in `test/mcp.e2e-spec.ts` with the official MCP client (`@modelcontextprotocol/client`) against `app.listen(0)`, not supertest.
- Connecting Claude Code for a manual check: `apps/api/README.md` → MCP server.

## Web (`apps/web/`)

- Pages are Server Components that call the API on the server via `src/shared/server/dal.ts` (`requireUser()`, `apiAsUser()`); the token stays in an httpOnly cookie and never reaches the browser.
- Folders in `src/app/(app)/`: a route keeps its `page.tsx`, `actions.ts` and `loading.tsx` at the top and, once it has several components, puts them in `_components/` (private, not a route); the header's menu and its actions are in `_shell/`. The rest of `src/` follows [ADR 0010](docs/adr/0010-web-feature-folders.md), the same base as the office app: `features/<domain>/` (`orders`, `staffing`, `users`, `session`, `vessels`) holds what one domain uses, `shared/` what several domains or none use (`ui/`, `i18n/`, `server/`, `user-roles`, `service-types`, `crew`, `week`, …), `styles/` the CSS. Dependencies run `app` → `features` → `shared`: ESLint fails a `shared/` file that imports a feature or a route, a feature that imports another feature or a route, and nobody imports another route's folder. Inside `features/` and `shared/` imports are relative (Vitest has no `@/` alias), in `app/` they use `@/`. A file goes to `shared/` when a second feature needs it.
- `src/proxy.ts` is Next.js 16's middleware: an optimistic cookie check only. Real auth is in the DAL.
- The one token that does reach the browser, on purpose and once, is a new personal access token on `(app)/access-tokens`: the user has to copy it into their AI client. That page is for project leads and admins only (`seesAiAssistants` in `shared/user-roles.ts`), a UX choice; the API allows every role.
- Error screens: `not-found.tsx` and `error.tsx` exist at `src/app` (full page, also catches `(app)/layout.tsx` failing) and in `(app)` (inside the header, same component). `global-error.tsx` is the last resort, without translations.
- i18n with next-intl, no locale in the URL: the language comes from `User.locale` (or Accept-Language before login). Add every UI string to both `messages/en.json` and `messages/de.json`; `pnpm typecheck` fails if German misses a key. Client Components only get the namespaces passed in `src/app/layout.tsx`. Labels of enum values never go in the app's messages: read them from `enums` (e.g. `t("enums.orderStatus.IN_PROGRESS")`, from `@hullops/vocabulary`), in web and office alike.
- Queries are `graphql()` documents from `@hullops/graphql`, passed to `apiAsUser`; result types come from `ResultOf`, never a hand-written interface. Never pass a query string.
- Enum codes and input limits come from `@hullops/graphql` (`ServiceType`, `ORDER_LIMITS.title`, `PHOTO_LIMITS`). Never write a `maxLength={…}` number in JSX. A list in a meaningful order is defined once, next to the rule that uses it, with `inDisplayOrder` (no general `constants/` folder): `SERVICE_TYPES` in `shared/service-types.ts`, `STATUS_FLOW` in `features/orders/order-status.ts`, `ROLES` in `shared/user-roles.ts`, `USER_LOCALES` in `shared/i18n/locales.ts`.
- Server Actions build their mutation input with a `build*Input` in `features/<domain>/*-input.ts`, which reads the form through `readForm()` (`shared/form-data.ts`) and returns `{ input }` typed as `InputOf<"…Input">`, or `{ invalid }`. It checks only the shape (required, known codes, numbers); business rules stay in the API.
- Photos go from the browser straight to object storage through signed URLs (`requestPhotoUploads`); the status update then sends only the keys. That needs a CORS rule on the bucket (`storage-init` in `docker-compose.yml`, `DEPLOYMENT.md` for R2). Shown with plain `<img>`, not `next/image`, because the signed URLs expire.

## Shared contract (`packages/graphql/`)

- Reads only `apps/api/src/schema.gql`; never import from `apps/web` or `apps/office`. Ships TypeScript source (no build step); `src/` imports without extensions, `scripts/` (run by Node) with `.ts`.
- `src/graphql-env.d.ts` and `src/enums.ts` are generated by `pnpm generate`; don't edit them. After a schema change, regenerate and commit with `schema.gql`: CI regenerates after the API's e2e tests and fails on a difference.
- One operation is limited to 8 root fields (aliases count), 8 levels and 300 fields (`QUERY_LIMITS`, `apps/api/src/graphql/query-limits.ts`, [ADR 0009](docs/adr/0009-graphql-query-limits.md)); over it the API answers `BAD_REQUEST`. A client query that needs more is split into requests; don't raise a limit to make a query pass.
- Error codes are defined in the API (`src/graphql/error-codes.ts`, no imports) and copied to `src/errors.ts` here (`ApiErrorCode`, `isApiErrorCode`); `errors.test.ts` fails until both match. Clients type their errors with it (web: `ApiError` in `shared/server/api.ts`; office: `api-error.ts`), so `error.code === "CONFLIKT"` doesn't compile.
- Input limits are defined in the API, per domain in a `src/<domain>/<domain>-limits.ts` without imports (used by the decorators, e.g. `@MaxLength(ORDER_LIMITS.title)`; never a bare number). `src/limits.ts` here is a copy for the clients; `limits.test.ts` fails until both match. Change both.
- Each client app adds the `gql.tada/ts-plugin` to the tsconfig that compiles its `src/` (web: `tsconfig.json`; office: `tsconfig.app.json`) and `gql.tada check` to its `typecheck` (see the package README). `tsc` skips plugins, so without that check a query that no longer matches the schema still compiles.

## UI (`packages/ui/`)

- Colours are tokens (`bg-surface`, `text-ink-muted`, `border-line`, `bg-accent`, `text-danger`), never palette classes (`text-slate-600`, `bg-white`): `scripts/check-design-tokens.ts` fails `pnpm lint` (web, office, ui). A new colour role is a new token in `theme.css`, light and dark. No `dark:` classes: dark mode is in the tokens.
- Buttons and inputs use `min-h-control` (`--spacing-control`): 44px by default, office sets 36px.
- Loading: a page's structure is a `Skeleton` (`@hullops/ui/skeleton`) sized like the real content, so nothing jumps; a spinner is only for short actions. Web: a `loading.tsx` per route next to the page, wrapped in `LoadingShell` (announces "Loading…" once). Inside a page, a part that needs its own slow requests is an async Server Component in `<Suspense>` with a skeleton fallback, so the heading and filters show at once (`OrderResults`, `PlanningBoard`, `MemberPicker`); give the boundary a `key` of the params it depends on, so a change shows the fallback again. Office: keep old data visible while it reloads (`keepPreviousData`), dim it and set `aria-busy` (`isPlaceholderData`). Motion respects `prefers-reduced-motion` (`motion-reduce:`).
- Interactive widgets with focus handling, keyboard navigation or positioning (dialog, popover, menu, combobox, select, tabs, date picker) come from a headless library (Radix Primitives or React Aria), styled with our tokens in `@hullops/ui`, not built by hand. Simple, stateless building blocks (`Button`, `TextField`, `Alert`, `Skeleton`) we build ourselves. A new library is a new dependency: ask first, and put its version in the `catalog:`.
- A component goes into `@hullops/ui` only if more than one app or page uses it, and then without framework imports (`next/*`, `react-router`), without hooks (it must work as a Server Component) and without translations (text via props). One file per component, imported by its own path (`@hullops/ui/button`), no barrel.

## Office (`apps/office/`)

- Feature folders (`docs/adr/0005-office-feature-folders.md`): `src/app/` (providers, routes, layout, error pages), `src/features/<name>/` (a feature's pages, queries, helpers and tests), `src/shared/` (`api/`, `i18n/`). Dependencies run `app` → `features` → `shared` only: a feature never imports another feature or `app/`, `shared/` never imports either. `pnpm lint` enforces it (`.oxlintrc.json` overrides), plus `import/no-cycle`.
- Files in kebab-case (`login-page.tsx`), named exports only (both linted), `@/` imports between folders and `./` within one, no extensions, no barrel `index.ts` files.
- Routes are one table, `createRoutes(queryClient)` in `src/app/routes.tsx` (React Router data mode); add pages as children of the pathless route, which has the page error boundary (`ErrorPage`, header stays). Everything under `/` needs a session (its loader, `requireSession`); only `/login` doesn't. `AppErrorBoundary` in `main.tsx` is the last resort, without translations. `/` has no page: it redirects to `/orders`.
- The order table's state (filters, sorting, page) is the URL, read and written only through `order-list-params.ts` in `features/orders/`; a value in the URL that isn't valid counts as not set. A change to a filter or the sorting goes back to page 1 (`withChange`). Tests that only need the app to land on its start page use `emptyOrderList()` from `src/test/orders.ts`.
- The order detail (`/orders/:orderId`, `order-detail-page.tsx`) treats `order: null` as not found, via `NotFoundPage` from `src/shared/ui/` (a page that features and `app/` both use lives in `shared/`). Comments are added with `addOrderComment`, then the `["order", id]` query is invalidated; a status update or photo never is, that stays in the mobile app.
- The planning board (`/planning`, `features/planning/`) shows one week (`?week=` is the Monday; anything invalid means next week). Moves go through `useMoveWorker` only: optimistic update, rollback on error, refetch in `onSettled`, `scope` so they run in order. A move is `moveWorker` (pure, `crew-board.ts`); the drop handler and the card's "Move to" list both call it, so tests use the list (jsdom can't measure a drag). The week helpers are the web app's, copied (`week.ts`).
- A SPA without a server of its own: everything in the bundle is public. Only `VITE_`-prefixed variables reach the browser, so never put a secret in `import.meta.env`. Dev-server settings (`API_PROXY_TARGET`) have no prefix.
- The browser talks only to its own origin: `/graphql` goes through Vite's `server.proxy` in dev and a Vercel rewrite in production (`apps/office/vercel.json`, which also has the SPA fallback to `index.html`; the API's address is written there, as rewrites can't read variables). No CORS for this app, and the session is an httpOnly cookie the API sets (`docs/adr/0003-auth-for-browser-clients.md`). Never keep a token in JavaScript or `localStorage`.
- Session in `src/features/session/` (flow: `docs/flows.md`): the app knows the user only from `me`. Under the session route read it with `useSessionUser()` (loader data); above the router with `useCachedSessionUser()`. Never `useQuery(meQuery)` for that: its observer outlives `queryClient.clear()`. Empty the cache at every change of user (login, logout, expiry), and clear it before navigating to `/login`, whose loader sends anyone with `me` in the cache back. Redirect targets from the URL go through `safeNextPath`. Which roles use the app is `usesOfficeApp` (UX only).
- Data goes through `request(DOCUMENT, variables)` in `src/shared/api/api.ts` (graphql-request), inside TanStack Query. Documents are `graphql()` from `@hullops/graphql`, never a query string; types come from `ResultOf`, never a hand-written interface.
- Every failed request throws an `ApiError` (`src/shared/api/api-error.ts`). React to its `code` (`ErrorCode`: the API's `ApiErrorCode` from `@hullops/graphql`, or `UNKNOWN`), never to the message. Queries retry only `UNKNOWN` and `INTERNAL_SERVER_ERROR` (`src/shared/api/query-client.ts`); mutations never retry.
- i18n with use-intl: add every string to both `messages/en.json` and `messages/de.json`; `pnpm typecheck` fails if German misses a key (`src/shared/i18n/messages.ts`).
- Tests are `src/**/*.test.{ts,tsx}` (Vitest, jsdom, no globals: import from `vitest`). Mock the API with MSW (`src/test/msw.ts`): `api.query(DOCUMENT, …)` with the real document (named, so MSW can match it), `apiErrorResponse(code)`, `loggedInAs()`/`loggedOut()` for `me`. Render pages with `renderApp(path)` (`src/test/render-app.tsx`), which wires everything as `main.tsx` does. Unmocked requests fail the test.

## Browser tests (`apps/web/e2e/`, `apps/office/e2e/`)

- What both suites share is `@hullops/playwright-config`: `apiServer()` (the API on a freshly seeded database), `e2eDatabaseUrl(suffix)` (an own database per app), `baseConfig` and `SEED_USERS`. Each app's `playwright.config.ts` adds only its web server, browser and ports.
- Office's tests: `session.e2e.ts` (login, cookie, logout, workers redirected) and `planning.e2e.ts`, the project lead's happy path (filter orders, open one, drag a worker on the planning board with the mouse, reload). Extend `planning.e2e.ts` with each office feature. The tests change the seeded plan and run in order, each putting it back; the shared login step is `e2e/login.ts` (imported with its `.ts` extension, the e2e project is `nodenext`).

- Playwright files are `*.e2e.ts` (Vitest picks up every `*.spec.ts`). `next build` type-checks them, so a broken test file stops the web server from starting.
- Tests start logged in: `test.use({ storageState: authFile("projectLead") })`. Seed users and `authFile` live in `e2e/auth.ts`, because a test file may not import another test file (`auth.setup.e2e.ts`).
- After login the UI is in the user's `locale`, not the browser's: Lena (project lead) and Mehmet (worker) are seeded with DE.
- Pages render some content twice for phone and desktop with one hidden by CSS (e.g. order cards and table). Prefer `getByRole`, which skips hidden elements; `getByText` finds both and fails in strict mode.
- On a failure, `test-results/*/` has `error-context.md` (a snapshot of what the browser saw) and `trace.zip` (`pnpm exec playwright show-trace <file>`), locally and in CI (`trace: "retain-on-failure"`).

## Data model (`apps/api/prisma/schema.prisma`)

- `Order` is the central entity. It belongs to a `Vessel` and a creating `User`, and has a `serviceType` and a `status` (`PLANNED` → `IN_PROGRESS` → `DONE`).
- Service-specific 1:1 details: `CleaningDetails` or `ProtectionDetails` (holds the kind, the materials list, and fields that apply only to coatings). The database doesn't check that these match `serviceType`, so application code must.
- `OrderAssignment`: the team on an order (User ↔ Order). Only active workers (`isActiveWorker`, `src/users/worker-rules.ts`, the same rule as for staffing and the crew plan), in the order's service area. Project leads change any team; a team lead only on his own vessels, with workers planned there. UI pickers must ask `users(role: WORKER, …)`.
- `StaffingRequest`: what a vessel's team lead asked for in one week (a Monday), with workers by name. `CrewAssignment`: the project lead's plan, one worker on one vessel per week (key: user + week).
- `StatusUpdate`: the order's history log, with optional `Photo`s (stored by object-storage key).
- "Overdue" (its due day has ended in Berlin, `dueDate < startOfYardDay(now)`, and `status != DONE`) is computed when needed, never stored. Dates are days (clients store 12:00 UTC); "today" and "this week" come from `yardDateOf`/`yardWeekStart` in `src/common/yard-time.ts` (`YARD_TIME_ZONE`), never from UTC date parts of `now`. `weekStartOf` is only for values that already are dates. Decision: `docs/adr/0008-yard-time-zone.md`.
