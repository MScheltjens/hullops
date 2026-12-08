# 6. Shared design tokens and a few framework-neutral components

- **Status:** accepted
- **Date:** 2026-12-08
- **Issue:** epic #88 (office app for project leads), before #94

## Context

There are two clients with one brand. `apps/web` is mobile-first, for workers and team leads on a phone at the yard. `apps/office` is for project leads at a desk. Both use Tailwind CSS v4, and both looked alike by accident rather than by agreement:

- **Colours were palette classes typed out everywhere.** Web used `zinc` greys (about 300 classes), office used `slate`, and both used `sky` for the primary action.
- **Dark mode only existed in web**, as about 140 `dark:` variants next to the light classes. Office had none.
- **The same button was copied** as a long class string about ten times in web, and once more in office.
- **The fonts differed.** Web loaded Geist, but a leftover `font-family: Arial` on `body` overrode it. Office used Tailwind's default font stack.

Changing a colour or adding dark mode meant editing hundreds of classes in two apps, and nothing stopped them drifting further apart.

What the solution has to do:

- **One source for the look**: colours, font, dark mode. Both apps use it, and changing it is one edit.
- **Code says what something is, not which colour it has**, so that dark mode and later changes don't touch the pages.
- **Components that work in both apps**, even though web renders React Server Components with Next.js and office is a Vite SPA with React Router, and the two use different i18n libraries.
- **Room for each app's density.** Workers with gloves on a phone need 44px tap targets; a project lead's tables don't.
- **Checked by the linter**, not only written down.

## Decision

**A workspace package, `packages/ui` (`@hullops/ui`), with two parts.**

### 1. Design tokens in one CSS file

`theme.css` defines **semantic** colours in Tailwind v4's CSS-first `@theme`, on top of Tailwind's palette:

| Token | For | Light | Dark |
|---|---|---|---|
| `canvas` | the page | slate-50 | slate-950 |
| `surface`, `surface-muted` | cards, header, inputs; hover | white, slate-100 | slate-900, slate-800 |
| `ink`, `ink-muted` | text, secondary text | slate-900, slate-600 | slate-100, slate-400 |
| `line` | borders | slate-300 | slate-700 |
| `accent`, `accent-hover`, `on-accent` | primary action, links, focus; text on it | sky-700, sky-800, white | sky-400, sky-300, slate-950 |
| `danger`, `warning`, `success` (+ `-soft`) | errors and statuses | red/amber/emerald-700 (on -50) | -400 (on -950) |

- **Classes use the tokens:** `bg-surface text-ink border-line`, never `bg-white text-slate-900`.
- **Dark mode lives in the tokens.** A `prefers-color-scheme: dark` block redefines the variables, and every utility reads them through `var()`. No page or component needs a `dark:` variant; office got dark mode without one.
- **Density is a token, not a prop.** `--spacing-control` (`min-h-control`) is the height of buttons and inputs: 44px by default, and 36px in office, which overrides the token in its own CSS. The same component fits each app, with no `size` to pass at every use.
- **The font is Geist** in both apps. Web gets it from `next/font` (`--font-geist-sans`), office from `@fontsource-variable/geist`. The token takes whichever is there.
- An app imports the file after Tailwind (`@import "@hullops/ui/theme.css"`). Its `@source` lets Tailwind see the classes in the package's components.

### 2. A few components, under strict rules

`Button` with `buttonClass()`, `TextField`, `Alert` and `StatusScreen`. Each one is there because both apps need it now. Others arrive with the feature that needs them; a `Badge` will come with the order table (#94).

- **No framework imports.** Links stay each app's own (`next/link`, React Router's `Link`) and get their look from `buttonClass()`.
- **No hooks**, so that every component also works as a Server Component in web. The one place this shows: `TextField` takes an `id` instead of generating one with `useId`.
- **No translations.** Text comes in as props or children, so the package doesn't depend on next-intl or use-intl, and the UI text stays with each app.
- **Accessible by default.** `TextField` ties the label to the input and reads out its hint and error (`aria-describedby`, `aria-invalid`). `Alert` announces problems at once (`role="alert"`) and other news politely (`role="status"`). `Button` defaults to `type="button"`, so it never submits a form by accident, and has a visible focus ring.
- **`className` is appended**, for layout (`mt-8`, `self-start`). It doesn't reliably override a variant's colours, because there is no class merging and so no extra dependency. To change the look, pick a variant.

### Checked: no palette classes outside the theme

`scripts/check-design-tokens.ts` fails `pnpm lint` when app code uses a palette colour (`text-slate-600`, `hover:bg-sky-700/50`, `bg-white`). Only `theme.css` may name the palette. It runs in office and in the package. Web follows once it has moved to the tokens.

## Alternatives considered

| Option | How | For | Against |
|---|---|---|---|
| **Semantic tokens in a CSS theme + a few neutral components** (chosen) | As above | One file for the look and dark mode; works with RSC and with a SPA; no new runtime dependency | A token per role to agree on; `className` can't override a variant |
| A shared Tailwind preset (JS config) | Tailwind v3's way to share a theme | Familiar | Tailwind v4 is CSS-first; a JS preset is the legacy path, and it would still leave palette classes in the code |
| shadcn/ui | Copies components into each app, built on Radix | Rich, accessible components | Copies drift apart per app (the problem this solves); client components with hooks; Radix as a dependency for four simple components |
| A full component library (with Storybook) | Every UI element in the package | Complete, documented | Far more than two apps with a handful of shared pieces need; slows down every UI change |
| Keep palette classes, agree on a list | Documentation only | No package | Nothing enforces it; dark mode stays hundreds of `dark:` classes |

## Consequences

- **New colours become tokens.** A colour that means something new is added to `theme.css` in light and dark, rather than reaching for the palette; the check enforces this.
- **Web moves to the tokens in its own PR.** It is a mechanical change of about 300 classes, removing its `dark:` variants, using `Button`/`buttonClass` instead of the copied strings, and fixing the Arial override so Geist shows. After that PR, the check runs in web too.
- **The contrast of the token pairs hasn't been measured yet.** They come from Tailwind's palette at the usual light/dark steps (text 900/100 on 50/950, muted 600/400). A measurement belongs in the web PR, with screenshots of both modes.
