import { graphql } from "@hullops/graphql";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { request } from "@/shared/api/api";
import { PAGE_SIZE, type OrderListParams } from "./order-list-params";

/**
 * One page of the table and the total over all pages, in one request. Both
 * take the same filters, and `ordersCount` ignores sorting and paging.
 */
export const ORDER_ROWS = graphql(`
  query OrderRows(
    $vesselId: ID
    $status: OrderStatus
    $serviceType: ServiceType
    $overdue: Boolean
    $sort: OrderSortInput
    $skip: Int!
    $take: Int!
  ) {
    orders(
      vesselId: $vesselId
      status: $status
      serviceType: $serviceType
      overdue: $overdue
      sort: $sort
      skip: $skip
      take: $take
    ) {
      id
      title
      serviceType
      status
      dueDate
      overdue
      vessel {
        id
        name
      }
    }
    ordersCount(
      vesselId: $vesselId
      status: $status
      serviceType: $serviceType
      overdue: $overdue
    )
  }
`);

/** The vessels the user can see, for the vessel filter. */
export const VESSEL_OPTIONS = graphql(`
  query VesselOptions {
    vessels {
      id
      name
    }
  }
`);

export function orderRowsQuery(params: OrderListParams) {
  return queryOptions({
    queryKey: ["orders", params],
    queryFn: () =>
      request(ORDER_ROWS, {
        vesselId: params.vesselId,
        status: params.status,
        serviceType: params.serviceType,
        overdue: params.overdue,
        sort: params.sort,
        skip: (params.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    // Keep showing the old rows while the next page or filter loads, instead
    // of flashing an empty table.
    placeholderData: keepPreviousData,
  });
}

export const vesselOptionsQuery = queryOptions({
  queryKey: ["vessels", "options"],
  queryFn: () => request(VESSEL_OPTIONS),
});
