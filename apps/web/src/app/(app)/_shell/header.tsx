import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requireUser } from "@/shared/server/dal";
import {
  canManageUsers,
  homePath,
  seesPlanning,
  seesWork,
} from "@/shared/user-roles";
import { PreferencesMenu } from "./preferences-menu";

/**
 * The header of every page that needs login: the app name, the links this
 * role may use and the preferences menu. `requireUser()` is cached per
 * request, so asking again here costs no second API call.
 */
export async function Header() {
  const user = await requireUser();
  const t = await getTranslations();

  /*
   * Mobile first: the base styles are for a phone, `sm:` adds the wider
   * layout. Everything tappable is at least 44px high (min-h-11), the size
   * Apple and Google recommend for fingers, also with work gloves.
   * One row on every screen: the user's own settings sit behind one
   * button (PreferencesMenu). The gaps are tight on a phone so that an
   * administrator's four links fit at 390px, also in German; on a
   * narrower phone the navigation scrolls sideways instead of wrapping.
   */
  return (
    <header className="border-b border-line-subtle bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl items-center gap-x-2.5 px-4 sm:gap-x-6">
        <Link
          href={homePath(user.role)}
          className="flex min-h-11 shrink-0 items-center text-base font-semibold tracking-tight sm:text-lg"
        >
          {t("common.appName")}
        </Link>
        <nav className="flex min-w-0 flex-1 gap-2.5 overflow-x-auto whitespace-nowrap sm:gap-5">
          {/* HR doesn't see the work; the API refuses it too. */}
          {seesWork(user.role) && (
            <>
              <Link
                href="/orders"
                className="flex min-h-11 items-center text-sm font-medium text-ink-muted hover:text-ink"
              >
                {t("nav.orders")}
              </Link>
              <Link
                href="/vessels"
                className="flex min-h-11 items-center text-sm font-medium text-ink-muted hover:text-ink"
              >
                {t("nav.vessels")}
              </Link>
              {/* Workers don't plan; the page and the API check too. */}
              {seesPlanning(user.role) && (
                <Link
                  href="/planning"
                  className="flex min-h-11 items-center text-sm font-medium text-ink-muted hover:text-ink"
                >
                  {t("nav.planning")}
                </Link>
              )}
            </>
          )}
          {/* Administrators and HR manage users; the page and the API check too. */}
          {canManageUsers(user.role) && (
            <Link
              href="/admin/users"
              className="flex min-h-11 items-center text-sm font-medium text-ink-muted hover:text-ink"
            >
              {t("nav.users")}
            </Link>
          )}
        </nav>

        <PreferencesMenu user={user} />
      </div>
    </header>
  );
}
