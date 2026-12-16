import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { CurrentUser } from "@/shared/server/dal";
import { USER_LOCALES } from "@/shared/i18n/locales";
import { seesAiAssistants } from "@/shared/user-roles";
import { logout, setLocale } from "./actions";
import { PopoverA11y } from "@/shared/ui/popover-a11y";

const PANEL_ID = "preferences";
const BUTTON_ID = "preferences-button";

/**
 * The user's own settings (who is logged in, language, AI assistants for
 * project leads and admins, log out) behind one button at the right of the header, so the header stays a
 * single row on a phone. On wider screens the button also shows the name and role.
 *
 * Built on the browser's popover (`popover` + `popovertarget`) instead of
 * our own menu code. The browser opens and closes it with the button,
 * closes it on Escape or a tap outside, and puts focus back on the button.
 * That works even without JavaScript, and the buttons inside are plain
 * Server Action forms, as before. PopoverA11y adds aria-expanded and moves
 * focus into the panel when it opens.
 *
 * This is the one exception to "no hidden menus" in docs/ux.md: personal
 * settings are rarely used and aren't part of the work.
 */
export async function PreferencesMenu({ user }: { user: CurrentUser }) {
  const t = await getTranslations("nav");
  const tEnums = await getTranslations("enums");
  const role = tEnums(`role.${user.role}`);

  return (
    <>
      <button
        id={BUTTON_ID}
        type="button"
        popoverTarget={PANEL_ID}
        aria-controls={PANEL_ID}
        aria-expanded={false}
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md px-2 text-sm text-ink hover:bg-surface-muted"
      >
        <PersonIcon />
        {/* The label: "Settings" for screen readers, plus the name, which
            is also visible on wider screens. */}
        <span className="sr-only">{t("preferences")}</span>
        <span className="sr-only max-w-64 truncate sm:not-sr-only">
          {user.name} · {role}
        </span>
      </button>

      <div
        id={PANEL_ID}
        popover="auto"
        role="dialog"
        aria-label={t("preferences")}
        // A popover is centred by default; place it under the button.
        className="fixed inset-auto top-[calc(env(safe-area-inset-top)+3.25rem)] right-4 m-0 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-line-subtle bg-surface p-4 text-sm text-ink shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-medium">{user.name}</div>
            <div className="text-ink-muted">{role}</div>
          </div>
          <button
            type="button"
            popoverTarget={PANEL_ID}
            popoverTargetAction="hide"
            className="-mt-2 -mr-2 min-h-11 min-w-11 shrink-0 rounded-md text-lg text-ink-muted hover:bg-surface-muted"
          >
            <span aria-hidden>×</span>
            <span className="sr-only">{t("close")}</span>
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <span className="text-ink-muted">{t("language")}</span>
          <div
            role="group"
            aria-label={t("language")}
            className="flex self-start overflow-hidden rounded-md border border-line"
          >
            {USER_LOCALES.map((locale, i) => (
              <form key={locale} action={setLocale.bind(null, locale)}>
                <button
                  type="submit"
                  // Focus lands here when the menu opens (see PopoverA11y).
                  data-autofocus={i === 0 ? "" : undefined}
                  aria-pressed={user.locale === locale}
                  className="min-h-11 min-w-11 px-3 font-medium aria-pressed:bg-ink aria-pressed:text-surface"
                >
                  {locale}
                </button>
              </form>
            ))}
          </div>
        </div>

        {/* Project leads and admins only: a UX choice, the API allows every role. */}
        {seesAiAssistants(user.role) && (
          <Link
            href="/access-tokens"
            className="mt-4 flex min-h-11 items-center rounded-md px-2 font-medium text-ink hover:bg-surface-muted"
          >
            {t("accessTokens")}
          </Link>
        )}

        <form action={logout} className="mt-4 border-t border-line-subtle pt-2">
          <button
            type="submit"
            className="min-h-11 w-full rounded-md px-2 text-left font-medium text-ink hover:bg-surface-muted"
          >
            {t("logout")}
          </button>
        </form>
      </div>
      <PopoverA11y panelId={PANEL_ID} buttonId={BUTTON_ID} />
    </>
  );
}

/** A person outline, drawn inline so the app needs no icon library. */
function PersonIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6 shrink-0"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  );
}
