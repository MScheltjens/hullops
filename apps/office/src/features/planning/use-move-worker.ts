import type { ResultOf } from "@hullops/graphql";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@/shared/api/api";
import { moveWorker, type Person } from "./crew-board";
import {
  PLAN_CREW_MEMBERS,
  PLANNING_BOARD,
  planningBoardQuery,
  UNPLAN_CREW_MEMBER,
} from "./planning-query";

type BoardData = ResultOf<typeof PLANNING_BOARD>;

/** Put `worker` on `vessel`, or off the plan with `null`. */
export type Move = { worker: Person; vessel: Person | null };

/**
 * Moves a worker on the board with an optimistic update: the card jumps at
 * once, and goes back where it was if the API refuses. Whatever happens, the
 * week is fetched again afterwards, so the board ends up showing what the API
 * holds (also when another project lead planned in the meantime).
 *
 * `scope` makes the moves run one after the other: two quick drags of the
 * same worker must reach the API in the order they were made.
 */
export function useMoveWorker(weekStart: string) {
  const queryClient = useQueryClient();
  const { queryKey } = planningBoardQuery(weekStart);

  return useMutation({
    scope: { id: "planning-board" },
    mutationFn: async ({ worker, vessel }: Move) => {
      if (vessel) {
        await request(PLAN_CREW_MEMBERS, {
          input: { userIds: [worker.id], vesselId: vessel.id, weekStart },
        });
      } else {
        await request(UNPLAN_CREW_MEMBER, { userId: worker.id, weekStart });
      }
    },
    onMutate: async ({ worker, vessel }) => {
      // An answer already on its way would overwrite the guess below.
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData<BoardData>(queryKey);
      if (before) {
        queryClient.setQueryData<BoardData>(queryKey, {
          ...before,
          crewPlan: moveWorker(before.crewPlan, worker, vessel),
        });
      }
      return { before };
    },
    onError: (_error, _move, context) => {
      if (context?.before) queryClient.setQueryData(queryKey, context.before);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
