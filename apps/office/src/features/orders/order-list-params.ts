import {
  ORDER_SORT_FIELD_VALUES,
  ORDER_STATUS_VALUES,
  SERVICE_TYPE_VALUES,
  SORT_DIRECTION_VALUES,
  type OrderSortField,
  type OrderStatus,
  type ServiceType,
  type SortDirection,
} from "@hullops/graphql";

/** Rows per page. The API allows at most 100. */
export const PAGE_SIZE = 25;

export type OrderSort = { field: OrderSortField; direction: SortDirection };

/**
 * What the order table shows: its filters, its sorting and its page. All of
 * it lives in the URL, so a view can be shared and survives a reload.
 *
 * `undefined` means "not set": no filter, or (for `sort`) the API's own order
 * of open orders first, soonest due date first.
 */
export type OrderListParams = {
  vesselId?: string;
  status?: OrderStatus;
  serviceType?: ServiceType;
  /** true: only overdue orders; false: only orders on time. */
  overdue?: boolean;
  sort?: OrderSort;
  /** Starts at 1. */
  page: number;
};

/** A value from a closed list, or undefined if the URL holds anything else. */
function oneOf<T extends string>(
  values: readonly T[],
  value: string | null,
): T | undefined {
  return values.find((candidate) => candidate === value);
}

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

function parseSort(searchParams: URLSearchParams): OrderSort | undefined {
  const field = oneOf(ORDER_SORT_FIELD_VALUES, searchParams.get("sort"));
  if (!field) return undefined;
  const direction =
    oneOf(SORT_DIRECTION_VALUES, searchParams.get("dir")) ?? "ASC";
  return { field, direction };
}

/**
 * Reads the table's state from the URL. The URL is typed by anyone, so a
 * value that isn't valid (an unknown status, `page=-3`, `page=abc`) counts as
 * not set, instead of reaching the API and failing there.
 */
export function parseOrderListParams(
  searchParams: URLSearchParams,
): OrderListParams {
  const overdue = searchParams.get("overdue");
  return {
    vesselId: searchParams.get("vessel") || undefined,
    status: oneOf(ORDER_STATUS_VALUES, searchParams.get("status")),
    serviceType: oneOf(SERVICE_TYPE_VALUES, searchParams.get("service")),
    overdue:
      overdue === "true" ? true : overdue === "false" ? false : undefined,
    sort: parseSort(searchParams),
    page: parsePage(searchParams.get("page")),
  };
}

/**
 * The URL for a state: the reverse of parseOrderListParams. Only what
 * differs from the default is written, so the plain table is `/orders`.
 */
export function toSearchParams(params: OrderListParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  if (params.vesselId) searchParams.set("vessel", params.vesselId);
  if (params.status) searchParams.set("status", params.status);
  if (params.serviceType) searchParams.set("service", params.serviceType);
  if (params.overdue !== undefined) {
    searchParams.set("overdue", String(params.overdue));
  }
  if (params.sort) {
    searchParams.set("sort", params.sort.field);
    searchParams.set("dir", params.sort.direction);
  }
  if (params.page > 1) searchParams.set("page", String(params.page));
  return searchParams;
}

/**
 * A change to a filter or the sorting starts again on page 1: page 4 of the
 * old list means nothing in the new one.
 */
export function withChange(
  params: OrderListParams,
  change: Partial<Omit<OrderListParams, "page">>,
): OrderListParams {
  return { ...params, ...change, page: 1 };
}

/**
 * What a click on a column header does: sort by it ascending, then
 * descending, then back to the API's default order. Another column starts
 * again at ascending.
 */
export function nextSort(
  current: OrderSort | undefined,
  field: OrderSortField,
): OrderSort | undefined {
  if (current?.field !== field) return { field, direction: "ASC" };
  if (current.direction === "ASC") return { field, direction: "DESC" };
  return undefined;
}
