import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth-context";
import { OrderStatus, ServiceType } from "../../graphql/enums";
import { ORDER_LIMITS } from "../../orders/order-limits";
import { OrderSortField, SortDirection } from "../../orders/order-sorting";
import type { OrdersService } from "../../orders/orders.service";
import {
  ORDER_LIST_INCLUDE,
  orderSummarySchema,
  toOrderSummary,
  type OrderForList,
} from "../mcp-views";
import { jsonResult } from "../tool-result";

const inputSchema = z.object({
  vesselId: z
    .string()
    .optional()
    .describe("Only orders on this vessel (an id from list_vessels)"),
  status: z.enum(OrderStatus).optional(),
  serviceType: z.enum(ServiceType).optional(),
  overdue: z
    .boolean()
    .optional()
    .describe("true: only overdue orders; false: only orders on time"),
  sortBy: z
    .enum(OrderSortField)
    .optional()
    .describe(
      "Without it: open orders first, soonest due date first; then done orders, latest first",
    ),
  sortDirection: z.enum(SortDirection).default("ASC"),
  skip: z.number().int().min(0).default(0),
  take: z.number().int().min(1).max(ORDER_LIMITS.pageSize).default(20),
});

const outputSchema = z.object({
  total: z.number().describe("Matching orders over all pages"),
  skip: z.number(),
  take: z.number(),
  orders: z.array(orderSummarySchema),
});

/**
 * `list_orders`: the orders the user may see, filtered, sorted and paged
 * like the `orders` and `ordersCount` queries, through the same service.
 */
export function registerListOrdersTool(
  server: McpServer,
  user: AuthUser,
  orders: OrdersService,
): void {
  server.registerTool(
    "list_orders",
    {
      title: "List orders",
      description:
        "Lists cleaning and protection orders on the vessels the user may see, with status, due date, vessel and team. " +
        "Filter by vessel, status, service type or overdue; page with skip/take, and use `total` to tell how many there are. " +
        "For one order's history, comments and details, call get_order.",
      inputSchema,
      outputSchema,
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const { sortBy, sortDirection, skip, take, ...filters } = args;
      const now = new Date();
      const [found, total] = await Promise.all([
        orders.findAll(
          {
            ...filters,
            skip,
            take,
            sort: sortBy
              ? { field: sortBy, direction: sortDirection }
              : undefined,
          },
          user,
          now,
          ORDER_LIST_INCLUDE,
        ),
        orders.count(filters, user, now),
      ]);
      return jsonResult({
        total,
        skip,
        take,
        // findAll can't type a run-time include; ORDER_LIST_INCLUDE is fixed.
        orders: (found as unknown as OrderForList[]).map((order) =>
          toOrderSummary(order, now),
        ),
      });
    },
  );
}
