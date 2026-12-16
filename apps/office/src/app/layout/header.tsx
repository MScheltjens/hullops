import { NavLink } from "react-router";
import { useTranslations } from "use-intl";
import { ORDERS_PATH } from "@/features/orders/orders-path";
import { PLANNING_PATH } from "@/features/planning/planning-path";
import { LogoutButton } from "@/features/session/logout-button";
import { useSessionUser } from "@/features/session/session";

export function Header() {
  const t = useTranslations();
  const user = useSessionUser();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <nav aria-label={t("nav.main")} className="flex items-center gap-6">
          <span className="font-semibold">{t("app.name")}</span>
          <NavLink
            to={ORDERS_PATH}
            className="text-sm text-ink-muted hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink"
          >
            {t("nav.orders")}
          </NavLink>
          <NavLink
            to={PLANNING_PATH}
            className="text-sm text-ink-muted hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink"
          >
            {t("nav.planning")}
          </NavLink>
        </nav>
        <span className="flex items-center gap-4 text-sm">
          <span className="text-ink-muted">{user.name}</span>
          <LogoutButton />
        </span>
      </div>
    </header>
  );
}
