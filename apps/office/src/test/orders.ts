import { HttpResponse } from "msw";
import { ORDER_ROWS, VESSEL_OPTIONS } from "@/features/orders/orders-query";
import { api } from "./msw";

/**
 * MSW handlers for an empty order table. For tests that only need the app to
 * have landed on its start page (`/` goes on to the orders) and don't look at
 * what is in the table.
 */
export function emptyOrderList() {
  return [
    api.query(ORDER_ROWS, () =>
      HttpResponse.json({ data: { orders: [], ordersCount: 0 } }),
    ),
    api.query(VESSEL_OPTIONS, () =>
      HttpResponse.json({ data: { vessels: [] } }),
    ),
  ];
}
