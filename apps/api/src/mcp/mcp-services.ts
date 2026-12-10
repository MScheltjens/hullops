import type { OrdersService } from "../orders/orders.service";
import type { CrewService } from "../staffing/crew.service";
import type { StaffingService } from "../staffing/staffing.service";
import type { VesselsService } from "../vessels/vessels.service";

/**
 * The services the MCP tools call. The tools never touch Prisma, so they
 * get the same visibility and role rules as the GraphQL resolvers for free.
 *
 * Nest injects these into McpController, which passes them on: the MCP
 * server is built per request, outside Nest's container, so it can't have
 * them injected itself.
 */
export interface McpServices {
  orders: OrdersService;
  vessels: VesselsService;
  staffing: StaffingService;
  crew: CrewService;
}
