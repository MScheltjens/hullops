export const ORDERS_PATH = "/orders";

/** The detail page of one order. */
export function orderPath(orderId: string): string {
  return `${ORDERS_PATH}/${encodeURIComponent(orderId)}`;
}
