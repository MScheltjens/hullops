import { Module } from "@nestjs/common";
import { CrewResolver } from "./crew.resolver";
import { CrewService } from "./crew.service";
import { StaffingResolver } from "./staffing.resolver";
import { StaffingService } from "./staffing.service";

@Module({
  providers: [StaffingResolver, StaffingService, CrewResolver, CrewService],
  // Also used by the MCP tools (src/mcp), which call services, never Prisma.
  exports: [StaffingService, CrewService],
})
export class StaffingModule {}
