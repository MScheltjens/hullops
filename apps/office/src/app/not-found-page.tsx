import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { primaryAction, StatusScreen } from "@/shared/ui/status-screen";

/** Any URL without a route. */
export function NotFoundPage() {
  const t = useTranslations();
  return (
    <StatusScreen title={t("notFound.title")} message={t("notFound.message")}>
      <Link to="/" className={primaryAction}>
        {t("nav.home")}
      </Link>
    </StatusScreen>
  );
}
