import { useTranslations } from "use-intl";

/** Any URL without a route. */
export default function NotFoundPage() {
  const t = useTranslations("notFound");
  return <h1 className="text-2xl font-semibold">{t("title")}</h1>;
}
