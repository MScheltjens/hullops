import { Module } from "@nestjs/common";
import { VesselsResolver } from "./vessels.resolver";
import { VesselsService } from "./vessels.service";

@Module({
  providers: [VesselsResolver, VesselsService],
  // Also used by the MCP tools (src/mcp), which call services, never Prisma.
  exports: [VesselsService],
})
export class VesselsModule {}
