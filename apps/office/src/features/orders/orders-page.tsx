import type { OrderSortField } from "@hullops/graphql";
import { ORDER_STATUS_VALUES, SERVICE_TYPE_VALUES } from "@hullops/graphql";
import { Alert } from "@hullops/ui/alert";
import { Button } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { OrderTable, OrderTableSkeleton } from "./order-table";
import {
  PAGE_SIZE,
  nextSort,
  parseOrderListParams,
  toSearchParams,
  withChange,
  type OrderListParams,
} from "./order-list-params";
import { orderRowsQuery, vesselOptionsQuery } from "./orders-query";

/**
 * All orders in one table for the project lead: filters, sorting and paging,
 * all kept in the URL (see order-list-params.ts).
 */
export function OrdersPage() {
  const t = useTranslations("orders");
  const [searchParams, setSearchParams] = useSearchParams();
  const params = parseOrderListParams(searchParams);

  const rows = useQuery(orderRowsQuery(params));
  // The filter still works without its options: a failed vessel list only
  // leaves the vessel filter empty.
  const vessels = useQuery(vesselOptionsQuery);

  function update(next: OrderListParams) {
    setSearchParams(toSearchParams(next));
  }

  const total = rows.data?.ordersCount ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Filters
        params={params}
        vessels={vessels.data?.vessels ?? []}
        onChange={(change) => update(withChange(params, change))}
      />
      {rows.isError && !rows.data && (
        <Alert className="mt-6">
          {t("loadFailed")}{" "}
          <Button variant="secondary" onClick={() => void rows.refetch()}>
            {t("retry")}
          </Button>
        </Alert>
      )}
      {rows.isPending && <OrderTableSkeleton />}
      {rows.data && rows.data.orders.length === 0 && (
        <p className="mt-6 text-ink-muted">{t("empty")}</p>
      )}
      {rows.data && rows.data.orders.length > 0 && (
        // keepPreviousData shows the old rows while a new filter, sort or
        // page loads: dim them, so it's clear something is happening.
        <div
          aria-busy={rows.isPlaceholderData}
          className={
            rows.isPlaceholderData
              ? "opacity-60 transition-opacity"
              : "transition-opacity"
          }
        >
          <OrderTable
            orders={rows.data.orders}
            sort={params.sort}
            onSort={(field: OrderSortField) =>
              update(withChange(params, { sort: nextSort(params.sort, field) }))
            }
          />
        </div>
      )}
      {rows.data && total > 0 && (
        <Pager
          page={params.page}
          pages={pages}
          total={total}
          onPage={(page) => update({ ...params, page })}
        />
      )}
    </>
  );
}

type FiltersProps = {
  params: OrderListParams;
  vessels: { id: string; name: string }[];
  onChange: (change: Partial<Omit<OrderListParams, "page">>) => void;
};

function Filters({ params, vessels, onChange }: FiltersProps) {
  const t = useTranslations();
  return (
    <form
      className="mt-6 flex flex-wrap items-end gap-4"
      onSubmit={(event) => event.preventDefault()}
    >
      <Select
        label={t("orders.filters.vessel")}
        value={params.vesselId ?? ""}
        onChange={(value) => onChange({ vesselId: value || undefined })}
        allLabel={t("orders.filters.allVessels")}
        options={vessels.map((vessel) => ({
          value: vessel.id,
          label: vessel.name,
        }))}
      />
      <Select
        label={t("orders.filters.status")}
        value={params.status ?? ""}
        onChange={(value) =>
          onChange({ status: ORDER_STATUS_VALUES.find((s) => s === value) })
        }
        allLabel={t("orders.filters.allStatuses")}
        options={ORDER_STATUS_VALUES.map((status) => ({
          value: status,
          label: t(`enums.orderStatus.${status}`),
        }))}
      />
      <Select
        label={t("orders.filters.serviceType")}
        value={params.serviceType ?? ""}
        onChange={(value) =>
          onChange({
            serviceType: SERVICE_TYPE_VALUES.find((s) => s === value),
          })
        }
        allLabel={t("orders.filters.allServiceTypes")}
        options={SERVICE_TYPE_VALUES.map((type) => ({
          value: type,
          label: t(`enums.serviceType.${type}`),
        }))}
      />
      <Select
        label={t("orders.filters.overdue")}
        value={params.overdue === undefined ? "" : String(params.overdue)}
        onChange={(value) =>
          onChange({
            overdue: value === "" ? undefined : value === "true",
          })
        }
        allLabel={t("orders.filters.anyDueState")}
        options={[
          { value: "true", label: t("orders.filters.overdueOnly") },
          { value: "false", label: t("orders.filters.onTimeOnly") },
        ]}
      />
    </form>
  );
}

type SelectProps = {
  label: string;
  value: string;
  allLabel: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

/**
 * A native <select>: keyboard and screen readers work out of the box, which
 * a hand-built dropdown would have to earn. "" is the option for no filter.
 */
function Select({ label, value, allLabel, options, onChange }: SelectProps) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-ink">
      {label}
      <select
        className={inputClass()}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

type PagerProps = {
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
};

function Pager({ page, pages, total, onPage }: PagerProps) {
  const t = useTranslations("orders.pager");
  const format = useFormatter();
  return (
    <nav
      aria-label={t("label")}
      className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <span className="text-ink-muted">
        {t("total", { count: format.number(total) })}
      </span>
      <span className="flex items-center gap-3">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          {t("previous")}
        </Button>
        <span>{t("page", { page, pages })}</span>
        <Button
          variant="secondary"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          {t("next")}
        </Button>
      </span>
    </nav>
  );
}
