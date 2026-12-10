import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth-context";
import { formatDateOnly, parseDateOnly, weekStartOf } from "../../common/week";
import type { McpServices } from "../mcp-services";
import { toVesselWeeks, vesselWeekSchema } from "../mcp-views";
import { errorResult, jsonResult, notFound } from "../tool-result";

const inputSchema = z.object({
  week: z
    .string()
    .describe(
      "Any day of the week, as YYYY-MM-DD; a week runs Monday to Sunday",
    ),
  vesselId: z
    .string()
    .optional()
    .describe("Only this vessel (an id from list_vessels); without it, all"),
});

const outputSchema = z.object({
  weekStart: z.string().describe("The Monday of the week"),
  vessels: z.array(vesselWeekSchema),
});

/**
 * `get_staffing`: one week's planning per vessel: what the team lead asked
 * for, and who the project lead planned there.
 */
export function registerGetStaffingTool(
  server: McpServer,
  user: AuthUser,
  services: Pick<McpServices, "staffing" | "crew" | "vessels">,
): void {
  server.registerTool(
    "get_staffing",
    {
      title: "Get the weekly staffing",
      description:
        "The planning of one week per vessel: how many workers its team lead asked for (and whom by name), " +
        "and which workers the project lead planned there. Takes any day of the week.",
      inputSchema,
      outputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ week, vesselId }) => {
      const day = parseDateOnly(week);
      if (!day)
        return errorResult(
          `week must be a date like 2026-10-26, got "${week}"`,
        );
      // The services take the week as its Monday; an assistant shouldn't
      // have to know that, so any day of the week works here.
      const weekStart = formatDateOnly(weekStartOf(day));

      const now = new Date();
      const vessel = vesselId
        ? await services.vessels.findOne(vesselId, user, now)
        : undefined;
      if (vesselId && !vessel) return notFound("vessel", vesselId);

      const [requests, crew] = await Promise.all([
        services.staffing.findForWeek(weekStart, user, now),
        services.crew.findForWeek(weekStart, user, now),
      ]);
      const onVessel = <T extends { vesselId: string }>(rows: T[]) =>
        vesselId ? rows.filter((row) => row.vesselId === vesselId) : rows;
      const vessels = toVesselWeeks(onVessel(requests), onVessel(crew));
      // A vessel asked for by id is always in the answer, even when nothing
      // is planned there yet, so "nothing" is an answer, not a missing row.
      if (vessel && vessels.length === 0) {
        vessels.push({
          vessel: { id: vessel.id, name: vessel.name },
          request: null,
          crew: [],
        });
      }
      return jsonResult({ weekStart, vessels });
    },
  );
}
