# 5. Feature folders and one naming convention in the office app

- **Status:** accepted
- **Date:** 2026-12-08
- **Issue:** epic #88 (office app for project leads), before #92

## Context

The office app (`apps/office`) was scaffolded with folders by kind of file: `pages/`, `components/`, `lib/`, `i18n/`. With five pages that is fine, but the app will grow by feature: the login (#92), the order table (#94), the order detail (#95) and the weekly planning board. In folders by kind, everything about orders ends up spread over three folders, and nothing says which file may use which.

It also followed other conventions than the rest of the monorepo: PascalCase file names and default exports (`StatusScreen.tsx`, `export default function`), where `apps/api` and `apps/web` use kebab-case and named exports (`status-screen.tsx`, `auth.guard.ts`). Imports were written three ways (`@/…`, `./x.ts`, `./x`).

What the structure has to do:

- **Code that changes together lives together.** A feature's page, its queries, its helpers and their tests sit in one folder, the way [ADR 0004](0004-shared-graphql-contract.md) already keeps each query next to the code that uses it.
- **Dependencies run one way**, so a feature can be changed or deleted without breaking another.
- **One convention across the monorepo**, so moving between apps costs nothing.
- **Checked by the linter**, not only written down.

## Decision

```
src/
  main.tsx            entry: creates the query client and the router, renders
  app/                wiring: providers, routes, layout and header, error pages
  features/<name>/    one folder per feature: pages, queries, helpers, tests
  shared/
    api/              request(), ApiError, the query client
    i18n/             locales and messages
    ui/               components with no knowledge of a feature
  test/               test setup
```

**Dependencies run one way: `app` → `features` → `shared`.**

- `shared/` imports nothing from `features/` or `app/`.
- A feature imports its own files (`./`) and `shared/`, never another feature or `app/`. Code two features need moves into `shared/`.
- `app/` may import everything; it is where features are put together (routes, header).

`.oxlintrc.json` enforces this with `no-restricted-imports` per folder (relative paths like `../../features/x` are caught too), and `import/no-cycle` forbids import cycles.

**Naming, as in `apps/api` and `apps/web`:**

- File names in kebab-case (`login-page.tsx`, `query-client.ts`), enforced by `unicorn/filename-case`. Besides consistency, this avoids a Git trap: macOS and Windows file systems ignore case, so a rename from `header.tsx` to `Header.tsx` can go unnoticed there and break the Linux build.
- Named exports only (`export function LoginPage`), enforced by `import/no-default-export`. A component has the same name in every file that imports it, and rename and find-references work across the app.
- Imports between folders go through the `@/` alias (`@/shared/api/api`), imports within a folder are relative (`./session`). No file extensions.
- Pages end in `-page.tsx`, tests sit next to the file they test as `*.test.ts(x)`.

**No barrel files** (`index.ts` that re-exports a folder). They hide where something is defined, slow down Vite's dev server (every import loads the whole folder) and make import cycles easy to create. Each import names the file.

## Alternatives considered

| Option                                                                      | How                                       | For                                                                                | Against                                                                                                                      |
| --------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Feature folders with `app`/`features`/`shared`** (chosen)                 | As above                                  | A feature is one folder; dependencies are explicit and linted; scales with the app | A decision per new file (feature or shared?); moving code to `shared/` when a second feature needs it                        |
| Folders by kind (as before)                                                 | `pages/`, `components/`, `lib/`, `hooks/` | Familiar from templates; no decisions                                              | A feature is spread over several folders; no rule about who uses what, so everything can depend on everything                |
| Feature folders with barrels (`features/orders/index.ts` as the public API) | Each feature exports what others may use  | A clear public surface per feature                                                 | Barrels cost dev-server speed and invite cycles; here features don't use each other at all, so there is no surface to define |
| Keep PascalCase and default exports                                         | Vite's template style                     | No renames                                                                         | Two conventions in one monorepo; the case-insensitive file system trap                                                       |

## Consequences

- Every move and rename was done with `git mv`, so `git log --follow` keeps each file's history.
- Adding a feature: create `src/features/<name>/`, add its pages to `app/routes.tsx`. If the header needs something from a feature (e.g. the logout button from the session feature in #92), `app/header.tsx` imports it, which the rules allow.
- `apps/web` and `apps/api` already use kebab-case and named exports. Whether they should follow the same folder rules is reviewed separately.
