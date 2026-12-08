import { useTranslations } from "use-intl";
import { LogoutButton } from "@/features/session/logout-button";
import { useSessionUser } from "@/features/session/session";

export function Header() {
  const t = useTranslations("app");
  const user = useSessionUser();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <span className="font-semibold">{t("name")}</span>
        <span className="flex items-center gap-4 text-sm">
          <span className="text-ink-muted">{user.name}</span>
          <LogoutButton />
        </span>
      </div>
    </header>
  );
}
