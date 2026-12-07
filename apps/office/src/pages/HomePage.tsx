import { useTranslations } from "use-intl";

/** Placeholder until the order overview lands. */
export default function HomePage() {
  const t = useTranslations("home");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-slate-600">{t("intro")}</p>
    </>
  );
}
