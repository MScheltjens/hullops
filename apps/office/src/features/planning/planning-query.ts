import { graphql } from "@hullops/graphql";
import { queryOptions } from "@tanstack/react-query";
import { request } from "@/shared/api/api";

/**
 * Everything the board needs for one week, in one request: who is planned
 * where (`crewPlan`), the columns (`vessels`) and the cards (`users` with
 * role WORKER). The API sorts the vessels and workers by name and only
 * returns active users.
 */
export const PLANNING_BOARD = graphql(`
  query PlanningBoard($weekStart: String!) {
    crewPlan(weekStart: $weekStart) {
      user {
        id
        name
      }
      vessel {
        id
        name
      }
    }
    vessels {
      id
      name
    }
    users(role: WORKER) {
      id
      name
    }
  }
`);

export const PLAN_CREW_MEMBERS = graphql(`
  mutation PlanCrewMembers($input: PlanCrewMembersInput!) {
    planCrewMembers(input: $input) {
      user {
        id
      }
    }
  }
`);

export const UNPLAN_CREW_MEMBER = graphql(`
  mutation UnplanCrewMember($userId: ID!, $weekStart: String!) {
    unplanCrewMember(userId: $userId, weekStart: $weekStart)
  }
`);

/** The cache key of one week's board; a prefix of it matches every week. */
export const PLANNING_KEY = ["planning"] as const;

export function planningBoardQuery(weekStart: string) {
  return queryOptions({
    queryKey: [...PLANNING_KEY, weekStart],
    queryFn: () => request(PLANNING_BOARD, { weekStart }),
  });
}
