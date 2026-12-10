import { McpServer } from "@modelcontextprotocol/server";
import {
  PLANNING_ROLES,
  WORK_ROLES,
  type AuthUser,
} from "../auth/auth-context";
import type { McpServices } from "./mcp-services";
import { registerGetOrderTool } from "./tools/get-order.tool";
import { registerGetStaffingTool } from "./tools/get-staffing.tool";
import { registerListOrdersTool } from "./tools/list-orders.tool";
import { registerListVesselsTool } from "./tools/list-vessels.tool";
import { registerPingTool } from "./tools/ping.tool";

/**
 * The HullOps MCP server for one request and one user.
 *
 * Stateless, like the MCP spec since 2026-07-28: every request gets a fresh
 * server, built for the user who sent it. A tool therefore never has to look
 * up who is calling; it receives the user when it's registered and applies
 * the same rules as the GraphQL resolvers (see docs/adr/0002).
 *
 * A user gets only the tools their role may use, with the same role lists
 * as the resolvers (@Roles). A tool that would always refuse is left out,
 * so the assistant doesn't offer what the user can't do: HR, which has no
 * business with the work, gets only `ping`.
 */
export function createHullOpsMcpServer(
  user: AuthUser,
  services: McpServices,
): McpServer {
  const server = new McpServer(
    { name: "hullops", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );
  registerPingTool(server, user);
  if (WORK_ROLES.includes(user.role)) {
    registerListOrdersTool(server, user, services.orders);
    registerGetOrderTool(server, user, services.orders);
    registerListVesselsTool(server, user, services.vessels);
  }
  if (PLANNING_ROLES.includes(user.role)) {
    registerGetStaffingTool(server, user, services);
  }
  return server;
}
