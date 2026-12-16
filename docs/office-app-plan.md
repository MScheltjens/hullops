# Plan: `apps/office` – React + Vite desktop app for project leads

Status: planned as epic #88, with sub-issues #89–#97.

## Why

`apps/web` is mobile first and built for the yard. Project leads plan from the office, on a large screen: they need tables, filters and a planning board. A second client also proves that the API stands on its own and can serve more than one frontend.

Secondary goal: practise a plain React SPA (React + Vite, client-side data fetching) next to the Next.js app.

## Scope

In scope (first version):

- Login for project leads (other roles get a "use the mobile app" message)
- Order list: table with filters (vessel, status, service type, overdue), sorting, paging
- Order detail: status history with photos, comments, team
- Weekly planning board: vessels as columns, workers as cards, drag a worker to plan them

Out of scope for now: creating or editing users and vessels (stays in `apps/web`), offline support, translations beyond EN/DE reuse.

## Stack

| Concern | Choice | Notes |
|---|---|---|
| Build | Vite + React 19 + TypeScript | `pnpm create vite apps/office --template react-ts` |
| Routing | React Router | Data routers not needed at first |
| Server state | TanStack Query | `invalidateQueries` after mutations is the counterpart of `revalidatePath` in `apps/web` |
| GraphQL client | `graphql-request` | Light; no Apollo cache next to TanStack Query |
| Types | `@hullops/graphql` (gql.tada, from `apps/api/src/schema.gql`; #82, [ADR 0004](adr/0004-shared-graphql-contract.md)) | Typed documents, no hand-written types, shared with `apps/web` |
| Forms | react-hook-form + Zod | Validation stays in the API; Zod only reshapes input |
| Styling | Tailwind CSS v4 | Same as `apps/web` |
| Drag and drop | dnd-kit | Accessible, keyboard support |
| Tests | Vitest + Testing Library; Playwright for one happy path | Mock the API with MSW in component tests |

## The one real decision: auth for a browser client

Today the API expects `Authorization: Bearer <accessToken>`. In `apps/web` the token lives in an httpOnly cookie that only the Next.js server reads, so it never reaches the browser. A Vite SPA has no server of its own, so that pattern does not carry over.

Options:

| Option | How | For | Against |
|---|---|---|---|
| A. Same-origin proxy | Serve the SPA and proxy `/graphql` to the API on the same site (Vite `server.proxy` in dev; a rewrite on the host in production). The proxy or the API sets an httpOnly cookie and turns it into the Bearer header. | Token stays out of JavaScript; no cross-site cookies | Needs a small piece of proxy/edge config |
| B. API sets an httpOnly cookie directly | Login mutation sets the cookie; guard accepts cookie or header; CORS with credentials | One place for auth | SPA and API on different sites (Vercel vs Railway) means `SameSite=None` cookies, which Safari blocks; needs CSRF protection |
| C. Bearer token in memory | SPA keeps the token in memory, short expiry, re-login or refresh token | Simplest; no API change | Token readable by JavaScript (XSS risk); lost on reload without a refresh flow |

Proposal: **A** for production, which keeps the existing rule "the token never reaches the browser's JavaScript". Record the choice as an ADR in `docs/adr/` and update the auth diagram in `docs/flows.md` (#89).

Note: a plain host rewrite (e.g. Vercel) only forwards the request; it can't turn a cookie into a Bearer header. So in practice A means the API sets and reads the cookie itself, as in B, but behind a same-origin rewrite. The ADR works this out.

## Steps (one sub-issue each)

| Issue | Step | Sprint |
|---|---|---|
| #89 | ADR: auth for browser clients (decide before writing login code) | 4 |
| #90 | Scaffold `apps/office`: Vite, TypeScript, Tailwind, lint, typecheck and test scripts in `pnpm -r` and CI | 4 |
| #91 | API client: `graphql-request` with `@hullops/graphql` (#82), error mapping to the API's codes | 4 |
| #92 | Login following the ADR; protected routes; project leads only | 4 |
| #93 | API: sorting and a total count on `orders` (today the order is fixed and there is no count) | 5 |
| #94 | Order table with filters in the URL (`useSearchParams`), sorting and paging | 5 |
| #95 | Order detail with history, photos, comments and team | 5 |
| #96 | Planning board (dnd-kit) on the existing crew plan mutations; optimistic update with rollback | 5 |
| #97 | One Playwright happy path in CI, `DEPLOYMENT.md` for hosting the SPA | 5 |

Component tests (Vitest + MSW) and docs go into each feature's own PR, not into a final step.

## Working with Claude on this (practice for the code challenge)

- Start each step by asking Claude to read the relevant code and propose a plan; approve or correct it before any code.
- One sub-issue per branch, small commits, review every diff, ask "why" when a choice is unclear.
- Keep `CLAUDE.md` current: add `apps/office` to Stack and Commands, and note SPA-specific rules (no secrets in `import.meta.env`, only `VITE_`-prefixed variables reach the browser).
- At the end of each PR, write down where you overruled Claude and why. That is the story to tell in an interview.

## Open questions

- Hosting: same Vercel project with a rewrite to the API, or a separate static host? Decided in #89.
- Does the planning board need real-time updates when two project leads plan at once, or is refetch on focus enough? Decided in #96: refetch on focus, no real-time updates.
- Overlap with #57 (Project lead dashboard): does it stay in `apps/web` or move to the office app?
