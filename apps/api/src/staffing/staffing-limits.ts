/**
 * Limits on staffing requests and the crew plan, used by staffing.inputs.ts
 * and crew.inputs.ts. No imports, so packages/graphql can compare its copy
 * for the clients with these (limits.test.ts there).
 */
export const STAFFING_LIMITS = {
  /** Most workers one vessel can ask for, or report, in a week. */
  maxWorkers: 500,
  note: 2000,
  /** Most workers one "plan crew" call can put on a vessel. */
  crewPerPlan: 200,
} as const;
