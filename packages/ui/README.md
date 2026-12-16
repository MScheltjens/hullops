# @hullops/ui

The HullOps look for every client: design tokens (a Tailwind CSS v4 theme) and a few components that work in both `apps/web` (Next.js, Server Components) and `apps/office` (Vite SPA). Why it is built this way: [ADR 0006](../../docs/adr/0006-shared-design-tokens.md).

## Use it in an app

```css
/* the app's main stylesheet */
@import "tailwindcss";
@import "@hullops/ui/theme.css";

/* optional: an app for a desk can be denser than the 44px default */
@theme {
  --spacing-control: 2.25rem;
}
```

Add `"@hullops/ui": "workspace:*"` to the app's dependencies, and the token check to its `lint` script:

```json
"lint": "oxlint --type-aware src/ && node ../../packages/ui/scripts/check-design-tokens.ts src"
```

## Tokens

Use the semantic names; never a palette colour (`slate-600`, `sky-700`, `white`). `pnpm lint` fails on those.

| Class part                                        | For                                                     |
| ------------------------------------------------- | ------------------------------------------------------- |
| `canvas`                                          | the page background (set on `body` by the theme)        |
| `surface`, `surface-muted`                        | cards, header, inputs; hover and quiet blocks           |
| `ink`, `ink-muted`                                | text, secondary text                                    |
| `line`, `line-subtle`                             | borders; card edges and dividers                        |
| `accent`, `accent-hover`, `on-accent`             | primary action, links, focus; text on accent or danger  |
| `accent-soft`                                     | a pale accent background                                |
| `scrim`, `on-scrim`                               | over photos and behind dialogs (dark in both modes)     |
| `danger`, `warning`, `success`, each with `-soft` | errors and statuses: text colour, and a pale background |
| `min-h-control`                                   | the height of buttons and inputs                        |

So `bg-surface text-ink border-line`, `text-ink-muted`, `bg-danger-soft text-danger`. Dark mode is in the tokens: no `dark:` classes.

## Components

Import each from its own path (no barrel file):

```tsx
import { Alert } from "@hullops/ui/alert";
import { Button, buttonClass } from "@hullops/ui/button";
import { StatusScreen } from "@hullops/ui/status-screen";
import { TextField } from "@hullops/ui/text-field";

<Button type="submit">{t("save")}</Button>
<Link to="/" className={buttonClass({ variant: "secondary" })}>{t("back")}</Link>
<TextField id="email" name="email" type="email" label={t("email")} error={emailError} />
<Alert>{t("login.invalid")}</Alert>
```

| Component                                       | Notes                                                                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Button`, `buttonClass({ variant, fullWidth })` | Variants `primary` (default), `secondary`, `ghost`, `danger`. `type` defaults to `"button"`; a submit button says `type="submit"`. `buttonClass` styles links.     |
| `TextField`                                     | Label, input, optional `hint` and `error`, tied together for screen readers. Needs an `id` that's unique on the page. `inputClass()` for inputs that don't fit it. |
| `Alert`                                         | `tone`: `danger` (default) and `warning` are `role="alert"`, `success` and `info` are `role="status"`.                                                             |
| `StatusScreen`                                  | A page-wide title, message and actions (not found, error).                                                                                                         |
| `Skeleton`                                      | A pulsing placeholder for content that is loading; size it like the real content. Hidden from screen readers (the page announces loading itself). |

Rules for adding a component: it is used by more than one app or page; no framework imports (no `next/*`, no `react-router`); no hooks (it has to work as a Server Component); no translations (text comes in as props). `className` is appended for layout and doesn't override the style.

## Scripts

```bash
pnpm lint        # oxlint + the token check on src/
pnpm typecheck
pnpm test        # Vitest + Testing Library (jsdom)
```
