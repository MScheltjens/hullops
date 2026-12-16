import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { buttonClass } from "@hullops/ui/button";
import { StatusScreen } from "@hullops/ui/status-screen";

/** Any URL without a route. */
export function NotFoundPage() {
  const t = useTranslations();
  return (
    <StatusScreen title={t("notFound.title")} message={t("notFound.message")}>
      <Link to="/" className={buttonClass()}>
        {t("nav.home")}
      </Link>
    </StatusScreen>
  );
}
