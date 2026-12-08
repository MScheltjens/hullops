import { useTranslations } from "use-intl";
import { LogoutButton } from "@/features/session/logout-button";
import { useSessionUser } from "@/features/session/session";

export function Header() {
  const t = useTranslations("app");
  const user = useSessionUser();
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <span className="font-semibold">{t("name")}</span>
        <span className="flex items-center gap-4 text-sm">
          <span className="text-slate-600">{user.name}</span>
          <LogoutButton className="rounded-md px-2 py-1 font-medium text-sky-700 hover:bg-slate-100 disabled:opacity-60" />
        </span>
      </div>
    </header>
  );
}
