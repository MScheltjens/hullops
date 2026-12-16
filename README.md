# HullOps

[![CI](https://github.com/MScheltjens/hullops/actions/workflows/ci.yml/badge.svg)](https://github.com/MScheltjens/hullops/actions/workflows/ci.yml)

HullOps is a planning tool for subcontractors who work on shipyards. Project leads plan cleaning and protection jobs on vessels, put a team on each job, and follow its progress until it's done.

**Live demo:** https://hullops.vercel.app (fictional data, reset every night). Pick a role on the login page to try it in one tap. Meant for a phone: open it there and add it to the home screen.

<p>
  <img src="docs/screenshots/login.png" alt="Login page with one-tap demo logins per role" width="24%">
  <img src="docs/screenshots/orders.png" alt="Order overview on a phone, with status and overdue badges" width="24%">
  <img src="docs/screenshots/order-detail.png" alt="Order details with a status update form" width="24%">
  <img src="docs/screenshots/planning.png" alt="Weekly planning per vessel: the team lead's request and the crew the project lead planned, by tapping" width="24%">
</p>

> **Status:** in development. The API covers vessels, orders, teams, comments, weekly staffing requests, the weekly crew plan, and login with roles; each role sees only the vessels it works on. The web app, in English and German, has login, the order overview, order details with status updates (with photos from the phone camera), comments and team management, creating orders, weekly planning with the crew plan, and user and vessel management. It is mobile first and installable as a PWA (see [Roadmap](#roadmap)).

## Ask an AI assistant

HullOps has an [MCP](https://modelcontextprotocol.io) server, so an assistant such as Claude can answer questions about the work: "Which orders are overdue?", "Did the team leads ask for more people next week than we planned?" It answers as the user who connected it, with the same rights as in the app: a team lead's assistant sees only his vessels, and HR's sees no work at all.

Try it against the live demo in three steps:

1. Log in on https://hullops.vercel.app as **Lena (project lead)**, open the settings menu → **AI assistants**, and create a token.
2. Copy the command shown with it into a terminal (Claude Code), or use the Claude Desktop config in [the API README](apps/api/README.md#connect-an-ai-client).
3. Ask away. The assistant reads orders, vessels and the weekly planning; it can't change anything yet (#43).

<img src="docs/screenshots/mcp-conversation.png" alt="Claude answering whether the team leads asked for more workers next week than are planned, with a table per vessel from the MCP tools" width="70%">

Tokens are revocable on the same page and reset with the demo every night. How rights are enforced, the tools and their answers: [apps/api/README.md → MCP server](apps/api/README.md#mcp-server).

## The domain

Subcontractors on a shipyard do two kinds of work, which can run at the same time on the same vessel:

- **Cleaning**: e.g. high-pressure cleaning of a hull, or cleaning a deck or interior.
- **Protection**: shielding parts of the ship while other trades work nearby. There are four kinds:
  - **Enclosure**: e.g. wooden boxes built around machines.
  - **Covering**: e.g. foil or tarpaulins.
  - **Floor protection**: protects the deck or floor.
  - **Coating**: has a target layer thickness.

Protection uses materials such as OSB (standard or fire-resistant), Proplex (3 mm or HD), and glass fiber fabric, which protects against fire and welding sparks.

Each job is an **order** for one vessel. An order moves from `PLANNED` to `IN_PROGRESS` to `DONE`, has a team of workers, and keeps a history of status updates with photos. An order is **overdue** when its due day has ended (in Berlin time) and it isn't done yet.

## Why it is built this way

HullOps comes from a real way of working. On the yard, planning and all communication run through WhatsApp, and Crewmeister holds working hours and leave. The goal is to move the **planning** out of chat threads into one place, and keep WhatsApp for what is genuinely live. The choices below follow from that.

**Who uses it, and why there are five roles**

| Role | Who | Why it exists |
|---|---|---|
| Project lead | The office | Plans orders, divides the workers over the vessels each week, passes on what the shipyard tells them, and invoices the customer. Sees every vessel. |
| Team lead (*Vorarbeiter*) | On the yard; leads one or more vessels | Knows what the vessel needs, so they ask for workers for the coming week themselves, including by name, and give the orders on their vessels to the workers planned there. Sees only their own vessels. |
| Worker | On the yard | Reads the plan and updates the status of their orders. Sees only the vessel they're planned on this week, and next week's once it's planned. |
| HR | Office | Hires people, so creates workers, team leads and project leads (recording absence is planned). Cannot create or touch administrators or other HR, and sees no orders, vessels or staffing. |
| Administrator | Technical | Manages accounts. Reads everything but doesn't run the work, so responsibilities stay separate. |

The shipyard's own people (the customer's side) have **no login**. The project lead enters what they say as free-text comments, so the app doesn't need accounts for other companies and stays single-tenant.

**Decisions and their reasons**

- **Mobile first, installable as a PWA.** Most use is on a phone on the yard: big tap targets, cards instead of wide tables, and "add to home screen" instead of an app store. There is no service worker because there is no offline mode.
- **Each role sees only its own vessels.** One rule in the API ([`vessel-scope.ts`](apps/api/src/vessels/vessel-scope.ts)) decides which vessels a user may see, and every query for orders, vessels, staffing and the crew plan uses it. An order or vessel out of sight returns `null`, the same as one that doesn't exist, so the answer doesn't reveal it.
- **A request is not a plan.** The team lead asks for workers; the project lead decides who goes where, one tap per worker, with one tap to accept everyone asked for by name. A worker is on one vessel per week (the database enforces it), and the plan is what a worker sees and what a team lead can hand out work to.
- **Workers can be requested by name.** Keeping the same people on the same vessel is better than rotating them, so the weekly request carries names, is prefilled from the week before, and warns when one worker is asked for by two vessels.
- **The API is language-neutral.** It sends codes (`CLEANING`, `IN_PROGRESS`) and the web app translates them, English and German, because it is mainly used in Germany.
- **Validation lives in the API.** The web forms only reshape input; the API checks every rule and reports all violations at once. Repeating the rules in the browser would let the two drift apart.
- **The API decides what you may do; the web app asks.** Where a page shows or hides an action based on a rule, it reads a field the API works out for the logged-in user, such as `Order.viewerCanUpdate` for the status update form. That field calls the same function the API enforces on the mutation, so what the page offers and what the API allows can't drift apart.
- **No shared rules package between the API and the web app.** A `packages/rules` workspace that both apps import would remove the copy, but it was rejected for three reasons. The web app would still make permission decisions on its own, and the API alone should do that. Both apps would need to build the package (NestJS compiles to CommonJS, Next.js bundles ESM), which is a lot of setup for a few small functions. And the two apps see the data in different shapes: the API has Prisma's `assignments[].userId`, while the web app has the GraphQL `team[].id`, so a shared function would need adapters on both sides. A field per decision is less code and keeps one source of truth.
- **The login token never reaches the browser.** Pages render on the server and call the API with the token from an httpOnly cookie.
- **Rights are checked where the data is.** The pages hide what you may not do, but the API and the Server Actions enforce it. Deactivating a user cuts off their existing token at once.
- **Emails are personal data.** Only the user themselves, administrators and HR (who manage the accounts) see an email address; everyone else works with names. The rule sits on the `email` field itself, so it holds wherever a user appears, not just in the user list.
- **Computed, not stored:** "overdue" is worked out when needed, so it can't go stale.
- **AI access follows the same rights.** An MCP endpoint lets an assistant such as Claude read and update the work as the logged-in user, behind the same guard and rules as the app. The assistant connects with a personal access token that the user creates and revokes in the app; it is stored only as a hash and works only for MCP, not for the GraphQL API (see [ADR 0002](docs/adr/0002-mcp-transport-and-auth.md)).
- **Demo data is public on purpose.** The seeded users share one published password, and the seeded administrator can lock the others out. That is fine for a demo (a nightly reset restores it) and is documented in [DEPLOYMENT.md](DEPLOYMENT.md); anything real starts without the seed.

**More detail:** [docs/ux.md](docs/ux.md) describes who uses the app, the bar it is held to (any new user can use it after an hour of explanation) and the main flows with sketches. [docs/caching.md](docs/caching.md) says what is cached, what is not and why. [docs/flows.md](docs/flows.md) shows the core flows as diagrams: login and auth, which vessels each role sees, the order status and the photo upload. [docs/adr/](docs/adr/) records the bigger technical decisions and their alternatives.

**Planned: leave and sickness from Crewmeister**

Workers have a profile in both systems, and you can't plan someone who is on leave. The plan is a small "availability" model in HullOps that the planning page uses (unavailable workers are marked, and a request by name for someone absent gives a warning), fed by interchangeable sources behind one interface: a demo source with sample data, and a Crewmeister source using its V3 absence API.

- **Not wired to a live Crewmeister account in the public demo**: Crewmeister's developer portal describes no sandbox (developers use the same production API as the apps), so it would need a real account with real employee data.
- **Only "unavailable" is stored, never the reason.** Sick leave is health data, and a planner needs to know *that* someone is away, not *why*.
- **A local copy, not live calls.** A sync writes absences into HullOps' own database, so the planning stays fast and keeps working when Crewmeister is slow or down.
- **Profiles are matched on email**, with an overview of who is and isn't linked.

This is not built yet; see the [Roadmap](#roadmap).

## Tech stack

| Part | Technology |
|---|---|
| API ([`apps/api`](apps/api)) | NestJS, GraphQL (Apollo, code-first), Prisma 7, PostgreSQL 16 |
| Web ([`apps/web`](apps/web)) | Next.js 16 (App Router, Server Actions), React 19, Tailwind CSS v4, next-intl (English/German) |
| Office ([`apps/office`](apps/office)) | React 19 + Vite single-page app, React Router, TanStack Query, Tailwind CSS v4, use-intl; in progress |
| Shared ([`packages/graphql`](packages/graphql)) | The API contract for the clients: query types via gql.tada, enums and input limits from the API's schema |
| Shared vocabulary ([`packages/vocabulary`](packages/vocabulary)) | The English and German words for roles, statuses, service types, protection kinds and materials, the same in both clients |
| Shared UI ([`packages/ui`](packages/ui)) | Design tokens (colours, Geist, dark mode) and basic components for both clients |
| Shared config ([`configs/tsconfig`](configs/tsconfig), [`configs/oxlint-config`](configs/oxlint-config), [`configs/vitest-config`](configs/vitest-config), [`configs/playwright-config`](configs/playwright-config)) | One level of TypeScript strictness, one set of lint rules and one test setup for every workspace; one version per dependency (pnpm catalog) |
| Tooling | pnpm workspaces, TypeScript 6 (all workspaces; 7 has no compiler API for gql.tada yet), Jest, Vitest, oxlint / ESLint, GitHub Actions |

## Getting started

You need **Node 24**, **pnpm 12** and **Docker**.

```bash
pnpm install                              # install all workspaces
docker compose up -d                      # Postgres 16 on :5432, RustFS (photo storage) on :9000

cp apps/api/.env.example apps/api/.env    # point the API at that database
cd apps/api
pnpm exec prisma migrate deploy           # create the tables
pnpm exec prisma generate                 # generate the typed database client
pnpm exec prisma db seed                  # optional: demo users, vessels and orders
cd ../..

pnpm dev                                  # API on :4000, web on :3000, office on :5173
```

Then open:

- http://localhost:4000/graphql: GraphiQL, to explore and try the API
- http://localhost:3000: the web app. Log in with a demo user from the seed, e.g. `lena.hoffmann@hullops.example` (password `hullops-dev`).

## Editor setup

The repo includes settings for VS Code and Cursor in [`.vscode/`](.vscode). When you open the project, the editor suggests the recommended extensions:

- **Language support:** Prisma, GraphQL, Tailwind CSS
- **Linting and formatting:** Oxc (oxlint) for the API, the office app and the packages, with shared rules; ESLint for the web app, for the Next.js rules; Prettier with its defaults everywhere, which formats on save
- **Jest:** reruns the API's unit tests for the files you save and shows ✓ and ✗ next to each test
- **Tooling:** Docker containers, GitHub Actions, `.env` highlighting

[`graphql.config.yml`](graphql.config.yml) points the GraphQL extension at the API's generated schema, so queries get autocomplete and validation.

## Repository layout

```
hullops/
├── apps/
│   ├── api/            NestJS GraphQL API and the Prisma schema; see apps/api/README.md
│   ├── web/            Next.js frontend; see apps/web/README.md
│   └── office/         React + Vite desktop app for project leads; see apps/office/README.md
├── packages/           code the apps import
│   ├── graphql/        @hullops/graphql, the API contract shared by the clients; see packages/graphql/README.md
│   ├── ui/             @hullops/ui, the shared look: design tokens and basic components
│   └── vocabulary/     @hullops/vocabulary, the EN/DE labels of the API's enums
├── configs/            settings the tools share, never imported by app code
│   ├── tsconfig/       @hullops/tsconfig, the shared TypeScript settings
│   ├── oxlint-config/  @hullops/oxlint-config, the shared lint rules
│   ├── vitest-config/  @hullops/vitest-config, the shared test setup for React components
│   └── playwright-config/  @hullops/playwright-config, what the browser tests share
├── .github/workflows/  CI
├── .vscode/            editor settings and recommended extensions
└── docker-compose.yml  local Postgres
```

## Common commands

Run these from the repository root:

```bash
pnpm dev                     # run API, web and office in parallel
pnpm -r lint                 # lint all apps
pnpm -r test                 # unit tests
pnpm --filter api test:e2e   # API end-to-end tests (use their own hullops_test database)
pnpm --filter web test:e2e   # browser tests with Playwright (see below)
pnpm --filter office test:e2e  # the office app's browser tests
pnpm -r build                # production builds
```

### Browser tests

Each client app has its own Playwright suite, set up the same way through [`@hullops/playwright-config`](configs/playwright-config/README.md): it starts the API and a production build of the app against the app's own database, reset to the demo seed before every run. Your dev servers can keep running.

- **Web** ([config](apps/web/playwright.config.ts), [tests](apps/web/e2e/)): API on 4100, web on 3100, database `hullops_e2e`, a mobile Chromium. Tests start logged in as a seed user through `test.use({ storageState: authFile("projectLead") })`.
- **Office** ([config](apps/office/playwright.config.ts), [tests](apps/office/e2e/)): API on 4200, the office build through `vite preview` on 4174 (its `/graphql` proxy stands in for the Vercel rewrite), database `hullops_office_e2e`, a desktop Chromium. Its happy path: log in as the project lead, filter the orders, open one, and drag a worker to another vessel on the planning board.

Once, install the browser: `pnpm --filter web exec playwright install chromium` (one install serves both apps). Add `--headed` to watch a run, and open the report of a failed run with `pnpm --filter web exec playwright show-report`.

## CI

Every push to `main` and every pull request runs [the CI workflow](.github/workflows/ci.yml) against a throwaway Postgres container. It installs dependencies, generates the Prisma client, applies migrations, then runs lint, type checks (including every client query against the API's schema), unit tests, API end-to-end tests and builds. It also fails when the committed GraphQL schema or the contract generated from it is out of date. A second job runs both apps' browser tests and uploads the Playwright reports when one fails.

## Deployment

The web app goes on Vercel, the API runs as a container (see [apps/api/Dockerfile](apps/api/Dockerfile)) next to a managed PostgreSQL. Steps, environment variables and caveats are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Roadmap

- [x] Monorepo, CI, data model
- [x] Prisma + GraphQL setup, vessel management
- [x] Orders: create with cleaning or protection details, status flow, team assignment, overdue flag
- [x] Seed data for demos
- [x] Authentication and roles (project lead, team lead, worker, HR, administrator)
- [x] Administrator: add users, change names, roles and service areas, reset passwords, deactivate and reactivate (`admin@hullops.example` in the demo data)
- [x] Web: login, order overview, English and German
- [x] Web: create orders, order details with comments, status updates and team assignment
- [x] Mobile first, installable as a PWA
- [x] Deployment: web on Vercel, API and PostgreSQL on Railway
- [x] Weekly staffing: the foreman's request per vessel and week, with workers asked for by name (prefilled from the week before, with a warning when one worker is asked for by two vessels), entered by the team lead or the project lead
- [x] Weekly crew plan: the project lead puts workers on vessels by tapping; each role sees only its own vessels; team leads give the orders on their vessels to their planned workers
- [x] Web: vessel management (project leads add vessels; everyone can see them)
- [x] Status updates with photos: taken or picked on the phone, shrunk in the browser, uploaded straight to object storage
- [x] Browser tests with Playwright in CI (more flows follow)
- [ ] MCP server, so an AI assistant can work with HullOps under the user's own rights (so far: read tools for orders, vessels and the weekly planning, and personal access tokens to connect; writing follows)
- [ ] Availability (leave and sickness) in the planning, with a demo source and a Crewmeister source
