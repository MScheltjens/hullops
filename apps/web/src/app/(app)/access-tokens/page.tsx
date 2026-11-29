import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { mcpUrlFrom } from "@/lib/access-token-input";
import { parseApiUrl } from "@/lib/api-url";
import { redirect } from "next/navigation";
import { apiAsUser, requireUser } from "@/lib/server/dal";
import { homePath, seesAiAssistants } from "@/lib/user-roles";
import { revokeAccessToken } from "./actions";
import { CreateTokenForm } from "./create-token-form";

interface AccessTokenRow {
  id: string;
  name: string;
  lastFour: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("accessTokens");
  return { title: t("title") };
}

/**
 * Personal access tokens for connecting an AI assistant over MCP (#41).
 * Only for project leads and administrators (see seesAiAssistants); others
 * typing the URL go to their start page.
 */
export default async function AccessTokensPage() {
  const user = await requireUser();
  if (!seesAiAssistants(user.role)) redirect(homePath(user.role));
  const { myAccessTokens } = await apiAsUser<{
    myAccessTokens: AccessTokenRow[];
  }>("{ myAccessTokens { id name lastFour createdAt lastUsedAt } }");
  const t = await getTranslations("accessTokens");
  const format = await getFormatter();
  const date = (value: string) =>
    format.dateTime(new Date(value), { dateStyle: "medium" });
  // The API_URL setting is public anyway (see DEPLOYMENT.md), so the page
  // can show the MCP address derived from it.
  const mcpUrl = mcpUrlFrom(parseApiUrl(process.env.API_URL));

  return (
    <div className="flex flex-col gap-8">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {t("subtitle")}
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("add")}</h2>
        <CreateTokenForm mcpUrl={mcpUrl} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("yourTokens")}</h2>
        {myAccessTokens.length === 0 ? (
          <p className="max-w-2xl rounded-md border border-dashed border-zinc-300 px-4 py-10 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            {t("empty")}
          </p>
        ) : (
          <ul className="flex max-w-2xl flex-col gap-3">
            {myAccessTokens.map((token) => (
              <li
                key={token.id}
                className="flex items-center gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{token.name}</div>
                  <div className="text-sm text-zinc-600 dark:text-zinc-400">
                    <span className="font-mono">…{token.lastFour}</span>
                    {" · "}
                    {t("createdAt", { date: date(token.createdAt) })}
                    {" · "}
                    {token.lastUsedAt
                      ? t("lastUsedAt", { date: date(token.lastUsedAt) })
                      : t("neverUsed")}
                  </div>
                </div>
                <form action={revokeAccessToken.bind(null, token.id)}>
                  <button
                    type="submit"
                    aria-label={t("revokeNamed", { name: token.name })}
                    className="min-h-11 rounded-md border border-red-300 px-4 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
                  >
                    {t("revoke")}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
