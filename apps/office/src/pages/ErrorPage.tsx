import { Link, useRouteError } from "react-router";
import { useTranslations } from "use-intl";
import StatusScreen, {
  primaryAction,
  secondaryAction,
} from "@/components/StatusScreen";

/**
 * Shown by React Router when a page throws while rendering (or, later, when
 * a query uses throwOnError). See routes.tsx for where it sits.
 *
 * "Try again" reloads the page: that resets React Router and TanStack Query
 * in one go, and after a deploy it also fetches the new bundle. The error
 * message is only shown in development; users can't act on a stack trace.
 */
export default function ErrorPage() {
  const error = useRouteError();
  const t = useTranslations();
  return (
    <StatusScreen title={t("error.title")} message={t("error.message")}>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={primaryAction}
      >
        {t("error.retry")}
      </button>
      <Link to="/" reloadDocument className={secondaryAction}>
        {t("nav.home")}
      </Link>
      {import.meta.env.DEV && (
        <pre className="mt-8 text-left text-xs whitespace-pre-wrap text-red-700">
          {error instanceof Error ? error.stack : String(error)}
        </pre>
      )}
    </StatusScreen>
  );
}
