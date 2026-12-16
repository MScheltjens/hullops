import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClass } from "@hullops/ui/button";
import { Skeleton } from "@hullops/ui/skeleton";
import { requireWorkUser } from "@/shared/server/dal";
import { STATUS_FLOW } from "@/features/orders/order-status";
import { SERVICE_TYPES } from "@/shared/service-types";
import { OrderResults } from "./order-results";

/** Keeps a search param only if it's one of the allowed values. */
function pick<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
): T | undefined {
  return typeof value === "string" &&
    (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orders");
  return { title: t("title") };
}

export default async function OrdersPage({
  searchParams,
}: PageProps<"/orders">) {
  // Filters live in the URL (?status=PLANNED&overdue=true), so a filtered
  // view can be bookmarked or shared, and the page needs no client state.
  const user = await requireWorkUser();
  const params = await searchParams;
  const status = pick(params.status, STATUS_FLOW);
  const serviceType = pick(params.serviceType, SERVICE_TYPES);
  const overdue = pick(params.overdue, ["true", "false"] as const);

  const t = await getTranslations("orders");
  const tEnums = await getTranslations("enums");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <p className="text-sm text-ink-muted">{t("subtitle")}</p>
        </div>
        {/* Hidden for workers; the API and the form page enforce the rule. */}
        {user.role === "PROJECT_LEAD" && (
          <Link href="/orders/new" className={`${buttonClass()} text-sm`}>
            {t("newOrder")}
          </Link>
        )}
      </div>

      {/* A plain GET form: submitting it just changes the URL's filters. */}
      <form className="grid grid-cols-2 items-end gap-3 text-sm sm:flex sm:flex-wrap">
        <Filter label={t("filters.status")} name="status" value={status}>
          <option value="">{t("filters.all")}</option>
          {STATUS_FLOW.map((s) => (
            <option key={s} value={s}>
              {tEnums(`orderStatus.${s}`)}
            </option>
          ))}
        </Filter>
        <Filter
          label={t("filters.serviceType")}
          name="serviceType"
          value={serviceType}
        >
          <option value="">{t("filters.all")}</option>
          {SERVICE_TYPES.map((s) => (
            <option key={s} value={s}>
              {tEnums(`serviceType.${s}`)}
            </option>
          ))}
        </Filter>
        <Filter label={t("filters.overdue")} name="overdue" value={overdue}>
          <option value="">{t("filters.all")}</option>
          <option value="true">{t("filters.onlyOverdue")}</option>
          <option value="false">{t("filters.onlyOnTime")}</option>
        </Filter>
        <button type="submit" className={buttonClass()}>
          {t("filters.apply")}
        </button>
        <Link
          href="/orders"
          className="flex min-h-11 items-center justify-center px-1 text-ink-muted hover:text-ink"
        >
          {t("filters.reset")}
        </Link>
      </form>

      {/* The key restarts the fallback when a filter changes. */}
      <Suspense
        key={`${status}${serviceType}${overdue}`}
        fallback={<ListSkeleton />}
      >
        <OrderResults
          status={status}
          serviceType={serviceType}
          overdue={overdue === undefined ? undefined : overdue === "true"}
        />
      </Suspense>
    </div>
  );
}

function Filter({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 font-medium">
      {label}
      <select
        name={name}
        defaultValue={value ?? ""}
        className="min-h-11 rounded-md border border-line bg-surface px-2 text-base font-normal"
      >
        {children}
      </select>
    </label>
  );
}

/** Five cards, as tall as the real ones, while the list loads. */
function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full" />
      ))}
    </div>
  );
}
