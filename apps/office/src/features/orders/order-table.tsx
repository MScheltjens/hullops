import type { OrderSortField, ResultOf } from "@hullops/graphql";
import { Skeleton } from "@hullops/ui/skeleton";
import { Link } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import type { ORDER_ROWS } from "./orders-query";
import type { OrderSort } from "./order-list-params";
import { orderPath } from "./orders-path";

type OrderRow = ResultOf<typeof ORDER_ROWS>["orders"][number];

type OrderTableProps = {
  orders: OrderRow[];
  sort: OrderSort | undefined;
  onSort: (field: OrderSortField) => void;
};

/**
 * The columns the API can sort on have a button in their header; the others
 * (title, service type) are plain text, because `OrderSortField` has no value
 * for them.
 */
export function OrderTable({ orders, sort, onSort }: OrderTableProps) {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <div className="mt-6 overflow-x-auto rounded-md border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-muted text-ink-muted">
          <tr>
            <SortableHeader field="VESSEL" sort={sort} onSort={onSort}>
              {t("orders.columns.vessel")}
            </SortableHeader>
            <th scope="col" className="px-4 py-2 font-medium">
              {t("orders.columns.title")}
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              {t("orders.columns.serviceType")}
            </th>
            <SortableHeader field="STATUS" sort={sort} onSort={onSort}>
              {t("orders.columns.status")}
            </SortableHeader>
            <SortableHeader field="DUE_DATE" sort={sort} onSort={onSort}>
              {t("orders.columns.dueDate")}
            </SortableHeader>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map((order) => (
            <tr key={order.id}>
              <td className="px-4 py-2">{order.vessel.name}</td>
              <td className="px-4 py-2 font-medium">
                <Link
                  to={orderPath(order.id)}
                  className="text-accent hover:underline"
                >
                  {order.title}
                </Link>
              </td>
              <td className="px-4 py-2">
                {t(`enums.serviceType.${order.serviceType}`)}
              </td>
              <td className="px-4 py-2">
                {t(`enums.orderStatus.${order.status}`)}
              </td>
              <td className="px-4 py-2">
                {format.dateTime(new Date(order.dueDate), {
                  dateStyle: "medium",
                })}
                {order.overdue && (
                  <span className="ml-2 rounded-md bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">
                    {t("orders.overdue")}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ARIA_SORT = { ASC: "ascending", DESC: "descending" } as const;

type SortableHeaderProps = {
  field: OrderSortField;
  sort: OrderSort | undefined;
  onSort: (field: OrderSortField) => void;
  children: string;
};

function SortableHeader({
  field,
  sort,
  onSort,
  children,
}: SortableHeaderProps) {
  const active = sort?.field === field ? sort : undefined;
  return (
    <th
      scope="col"
      className="px-4 py-2 font-medium"
      aria-sort={active ? ARIA_SORT[active.direction] : undefined}
    >
      <button
        type="button"
        className="inline-flex items-center gap-1 font-medium hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
        onClick={() => onSort(field)}
      >
        {children}
        <span aria-hidden="true">
          {active ? (active.direction === "ASC" ? "↑" : "↓") : ""}
        </span>
      </button>
    </th>
  );
}

const SKELETON_ROWS = 8;

/**
 * Stands in for the table on the first load. Rows have the height of real
 * ones (px-4 py-2 around a text-sm line), so the page doesn't jump when the
 * orders arrive.
 */
export function OrderTableSkeleton() {
  const t = useTranslations("orders");
  return (
    <div
      role="status"
      className="mt-6 overflow-hidden rounded-md border border-line"
    >
      <span className="sr-only">{t("loading")}</span>
      <div className="h-9 bg-surface-muted" />
      <div className="divide-y divide-line">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className="flex items-center gap-4 px-4 py-2">
            <Skeleton className="h-5 w-1/5" />
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-5 w-1/6" />
            <Skeleton className="h-5 w-1/6" />
          </div>
        ))}
      </div>
    </div>
  );
}
