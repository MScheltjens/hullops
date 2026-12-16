# 10. Feature folders in the web app, the same base as the office app

- **Status:** accepted
- **Date:** 2026-12-16
- **Issue:** #171 (builds on #165 and #167)

## Context

[ADR 0005](0005-office-feature-folders.md) gave the office app `app` → `features` → `shared`, checked by the linter. The web app grew differently: `lib/<domain>/` (since #165), `components/`, `i18n/`, `lib/server/`, and routes with their own components (#167). Nothing says which of them may import which, and a route could import another route's folder (`orders/[id]/page.tsx` imported `orders/status-badge`, fixed in #165).

Both apps are worked on by the same people, so the base of `src/` should look the same. They differ where the framework differs: Next.js fixes `app/` as the route tree, the file names `page`, `layout`, `loading`, `error` and `proxy.ts`, and runs on the server.

## Decision

```
src/
  app/             Next.js routes: page, actions, loading; a route's own
                   components in _components/, the header's menu in _shell/
  features/<name>/ one folder per domain: logic, input builders, components
                   that several routes of that domain use, and their tests
  shared/          nothing domain-specific: ui/, i18n/, server/ (API client,
                   data access layer, session) and helpers every feature uses
  styles/          globals.css
```

The office app has the same base (`app/`, `features/`, `shared/`, `styles/`); its `app/` is grouped by role, `layout/` (frame, header) and `errors/`, and the web header is in `app/(app)/_shell/header.tsx`. In both apps the header stays at the `app` level because it joins several features.

**Dependencies run one way, as in the office app: `app` → `features` → `shared`.**

- `shared/` imports nothing from `features/` or `app/`.
- A feature imports itself (`./`) and `shared/`, never another feature or `app/`. Code two features need moves into `shared/`. In this move that is `user-roles`, `service-types`, `crew` and `week`.
- `app/` may import everything. A route never imports from another route's folder; what two routes use goes into a feature or into `shared/`.

ESLint enforces it with `no-restricted-imports` per folder (`eslint.config.mjs`; relative paths are caught too) and `import/no-cycle`, next to the convention rules that web already has. Naming and the ban on barrel files are those of ADR 0005. One difference in aliases: inside `features/` and `shared/` imports are relative, because Vitest has no `@/` alias and these files are what the unit tests load; `app/` uses `@/`.

**What stays Next.js-specific:** the route folders in `app/`, `proxy.ts` (the file name is Next's), `global.d.ts`. `src/` stays: it keeps code apart from the many config files in the app's root (see the answer in #167).

**Rule of thumb for a new file:** one route uses it → next to the page; several routes of one domain → `features/<domain>/`; several domains or no domain → `shared/`.

## Alternatives considered

| Option                                  | For                                                   | Against                                                                                                    |
| --------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Same base as office** (chosen)        | One structure to learn; one rule, linted in both apps | A decision per new file; code moves to `shared/` when a second feature needs it                            |
| Keep `lib/<domain>/` and `components/`  | No work                                               | No import rule; a second layout to remember                                                                |
| Everything in `app/` next to the routes | Next's own colocation                                 | Domain logic spread across route folders; routes would import each other                                   |
| Drop `src/`                             | One path segment less                                 | Config files and code mix in the root; every script and rule that mentions `src/` changes (all three apps) |

## Consequences

- About 60 files moved and their imports changed, no behaviour change. The next-intl plugin is pointed at `src/shared/i18n/request.ts`.
- Web and office read the same: a feature is one folder, shared code is in `shared/`.
- `shared/` can grow into a catch-all. The rule: a file goes there only when a second feature uses it or it has no domain.
- Features with one or two files (`session`, `vessels`) are small on purpose; they get their siblings when the domain grows.
