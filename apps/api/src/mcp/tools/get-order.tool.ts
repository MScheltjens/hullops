import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth-context";
import type {
  OrdersService,
  OrderWithRelations,
} from "../../orders/orders.service";
import { orderDetailSchema, toOrderDetail } from "../mcp-views";
import { jsonResult, notFound } from "../tool-result";

const inputSchema = z.object({
  orderId: z.string().describe("An id from list_orders"),
});

/** `get_order`: one order with everything about it, if the user may see it. */
export function registerGetOrderTool(
  server: McpServer,
  user: AuthUser,
  orders: OrdersService,
): void {
  server.registerTool(
    "get_order",
    {
      title: "Get an order",
      description:
        "One order in full: its details (cleaning method or protection kind and materials), the team, " +
        "the status history with notes, and the comments relayed from the shipyard.",
      inputSchema,
      outputSchema: orderDetailSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ orderId }) => {
      const now = new Date();
      // Without an include, findOne loads everything (ORDER_INCLUDE).
      const order = await orders.findOne(orderId, user, now);
      if (!order) return notFound("order", orderId);
      return jsonResult(toOrderDetail(order as OrderWithRelations, now));
    },
  );
}
