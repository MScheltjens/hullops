import { useTranslations } from "use-intl";
import { StatusScreen } from "@hullops/ui/status-screen";
import { LogoutButton } from "./logout-button";

/**
 * Shown instead of the app to a role it isn't for (see usesOfficeApp):
 * workers and team leads plan and report on their phone, in the web app.
 */
export function UseMobileAppNotice() {
  const t = useTranslations("useMobileApp");
  return (
    <StatusScreen title={t("title")} message={t("message")}>
      <LogoutButton variant="primary" />
    </StatusScreen>
  );
}
