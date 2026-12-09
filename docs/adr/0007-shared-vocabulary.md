# 7. A shared vocabulary for the API's enums, not shared UI texts

- **Status:** accepted
- **Date:** 2026-12-09
- **Issue:** epic #88 (office app for project leads), before #94

## Context

The API is language-neutral: roles, service types, order statuses, protection kinds and materials are codes (`PROJECT_LEAD`, `GLASS_FIBER_FABRIC`). The clients turn them into words, in English and German. Until now only `apps/web` did, and its labels lived in its own messages:

- **The same labels appeared several times.** Service types were in `orders.serviceType`, `orderForm.serviceTypes` and `admin.serviceTypeNames`, and roles in `nav.roles` and `admin.roles`.
- **The copies had already drifted.** In German, the menu called a project lead *Projektleitung* and a worker *Fachkraft*, while user management said *Projektleiter* and *Mitarbeiter*. These are words people use on the yard to talk about each other, so two names for one role is a real problem.
- **A second client was coming.** The office app's order table (#94) shows statuses, service types and materials. Without a shared source, every label would be copied a third time and drift further.

What the solution has to do:

- **One word per enum value per language**, the same on the worker's phone and on the project lead's screen.
- **Complete by construction.** When the API adds an enum value, the build fails until it has a label in every language.
- **The API stays language-neutral** (a rule in `CLAUDE.md`), and `@hullops/graphql`, the API contract, stays free of translations.

## Decision

**A workspace package, `packages/vocabulary` (`@hullops/vocabulary`), with the labels of the API's enums and nothing else.**

- **One TypeScript object per language** (`src/en.ts`, `src/de.ts`). Each `satisfies Vocabulary`, a type built from `Record<Role, string>`, `Record<ServiceType, string>`, … over the enums in `@hullops/graphql`. A missing label is a type error that names the value.
- **Each app merges it into its messages as the `enums` namespace**: in `apps/web`'s `i18n/request.ts`, in `apps/office`'s `shared/i18n/messages.ts`. Code reads `t("enums.orderStatus.IN_PROGRESS")` and ``t(`enums.material.${m}`)``, typed like every other key.
- **The duplicate blocks in web are gone.** Every label now comes from `enums`.
- **The German role names are settled:** *Projektleitung* and *Fachkraft*. They name the function rather than the person, so one word fits everyone in the role.
- **Tests** check what types can't: no empty labels, and the shipyard terms are actually translated (*Schweißschutzdecke*).

**The UI texts stay in each app.** Buttons, headings, messages and errors are not shared.

## Alternatives considered

| Option | How | For | Against |
|---|---|---|---|
| **Vocabulary package, UI texts per app** (chosen) | As above | The words that must agree do; complete by type; no coupling of the apps' copy | One more package; a namespace (`enums`) that comes from outside the app's JSON |
| Labels in `@hullops/graphql` | Next to the generated enums | No extra package | Puts language into the API contract, which is language-neutral by design; the contract would change whenever a word changes |
| One `packages/i18n` with all texts | Both apps read one set of messages | Maximum sharing | The apps speak to different people (worker on a phone, lead at a desk): their copy differs and should be free to; every change to one app's text would touch the other's |
| Keep copies per app | As before | Nothing new | The drift already happened in one app; a second app would make it worse |
| Labels from the API | The API returns `{ code, label }` | One source, even for future clients | Breaks the language-neutral API, needs the user's language on every request, and still leaves UI texts in the apps |

## Consequences

- **A new enum value is caught early.** When the API adds a role, status or material, `pnpm --filter @hullops/graphql generate` updates the enum, and `pnpm typecheck` fails in `packages/vocabulary` until both languages have a label.
- **Changing a word is one edit**, and both apps show it.
- **What counts as vocabulary:** labels for enum values only. A sentence that uses one ("Mark as done") is UI text and stays in the app.
