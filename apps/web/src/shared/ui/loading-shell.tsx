import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

/**
 * The wrapper of a page's loading skeleton: announces "Loading…" to screen
 * readers once, while the skeleton boxes inside stay hidden from them.
 */
export async function LoadingShell({ children }: { children: ReactNode }) {
  const t = await getTranslations("status");
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">{t("loading")}</span>
      {children}
    </div>
  );
}
