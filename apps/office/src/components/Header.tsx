import { useTranslations } from "use-intl";

export default function Header() {
  const t = useTranslations("app");
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-6 py-3 font-semibold">
        {t("name")}
      </div>
    </header>
  );
}
