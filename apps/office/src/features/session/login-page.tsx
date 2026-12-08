import { useTranslations } from "use-intl";

/**
 * The login page. A placeholder for now: the form (startSession, errors per
 * ApiError code, then on to `next` via safeNextPath) is the next step.
 */
export function LoginPage() {
  const t = useTranslations("login");
  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
    </main>
  );
}
