import { Module } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { StaffingModule } from "../staffing/staffing.module";
import { VesselsModule } from "../vessels/vessels.module";
import { McpController } from "./mcp.controller";

/**
 * The MCP server (epic #39). Tools import the existing services, never
 * Prisma directly, so they follow the same rules as the GraphQL API.
 */
@Module({
  imports: [OrdersModule, VesselsModule, StaffingModule],
  controllers: [McpController],
})
export class McpModule {}
