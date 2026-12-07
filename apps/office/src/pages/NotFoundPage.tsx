import { Link } from "react-router";
import { useTranslations } from "use-intl";
import StatusScreen, { primaryAction } from "@/components/StatusScreen";

/** Any URL without a route. */
export default function NotFoundPage() {
  const t = useTranslations();
  return (
    <StatusScreen title={t("notFound.title")} message={t("notFound.message")}>
      <Link to="/" className={primaryAction}>
        {t("nav.home")}
      </Link>
    </StatusScreen>
  );
}
