import { Module } from "@nestjs/common";
import { OrdersResolver } from "./orders.resolver";
import { OrdersService } from "./orders.service";

@Module({
  providers: [OrdersResolver, OrdersService],
  // Also used by the MCP tools (src/mcp), which call services, never Prisma.
  exports: [OrdersService],
})
export class OrdersModule {}
