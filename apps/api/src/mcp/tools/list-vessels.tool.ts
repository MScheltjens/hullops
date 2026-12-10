import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth-context";
import type { VesselsService } from "../../vessels/vessels.service";
import { toVessel, vesselSchema } from "../mcp-views";
import { jsonResult } from "../tool-result";

const outputSchema = z.object({ vessels: z.array(vesselSchema) });

/** `list_vessels`: the vessels the user may see, by name. */
export function registerListVesselsTool(
  server: McpServer,
  user: AuthUser,
  vessels: VesselsService,
): void {
  server.registerTool(
    "list_vessels",
    {
      title: "List vessels",
      description:
        "Lists the vessels the user may see, by name, with their team lead. " +
        "Use it to turn a vessel's name into the id the other tools take.",
      outputSchema,
      annotations: { readOnlyHint: true },
    },
    async () => {
      const found = await vessels.findAll(user);
      return jsonResult({ vessels: found.map(toVessel) });
    },
  );
}
