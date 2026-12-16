import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@hullops/ui/skeleton";
import { requireWorkUser } from "@/lib/server/dal";
import { homePath, seesPlanning } from "@/lib/users/user-roles";
import {
  addWeeks,
  isoWeek,
  parseWeekParam,
  toDateOnly,
} from "@/lib/staffing/week";
import { PlanningBoard } from "./_components/planning-board";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("planning");
  return { title: t("title") };
}

export default async function PlanningPage({
  searchParams,
}: PageProps<"/planning">) {
  const user = await requireWorkUser();
  // The API refuses workers the staffing requests, so send a typed-in URL
  // back to their start page instead of the error page.
  if (!seesPlanning(user.role)) redirect(homePath(user.role));
  const params = await searchParams;
  const week = parseWeekParam(params.week, new Date());
  const weekStart = toDateOnly(week);
  const previousWeek = toDateOnly(addWeeks(week, -1));

  const t = await getTranslations("planning");
  const format = await getFormatter();
  const day = (date: Date) =>
    format.dateTime(date, { day: "numeric", month: "short", timeZone: "UTC" });
  const lastDay = new Date(week.getTime() + 6 * 86_400_000);

  const nav =
    "flex min-h-11 items-center rounded-md border border-line px-4 text-sm font-medium hover:bg-surface-muted";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-ink-muted">{t("subtitle")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/planning?week=${previousWeek}`} className={nav}>
          ← {t("previousWeek")}
        </Link>
        <div className="font-medium">
          {t("week", { number: isoWeek(week) })}{" "}
          <span className="font-normal text-ink-muted">
            {day(week)} – {day(lastDay)}
          </span>
        </div>
        <Link
          href={`/planning?week=${toDateOnly(addWeeks(week, 1))}`}
          className={nav}
        >
          {t("nextWeek")} →
        </Link>
      </div>

      <Suspense key={weekStart} fallback={<BoardSkeleton />}>
        <PlanningBoard user={user} week={week} />
      </Suspense>
    </div>
  );
}

/** One block per vessel, as tall as the real ones, while the board loads. */
function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-36 w-full" />
      ))}
    </div>
  );
}
