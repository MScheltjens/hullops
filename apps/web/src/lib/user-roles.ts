import { inDisplayOrder, type Role } from "@hullops/graphql";

/**
 * Which roles may manage which users, and where each role starts. Plain
 * functions, like the other files in this folder. The screens only use them
 * to show the right choices; the API enforces the same rules
 * (apps/api/src/users/user-rules.ts).
 */

export type { Role };

/** Every role, in the order the user management shows them. */
export const ROLES = inDisplayOrder<Role>()([
  "WORKER",
  "TEAM_LEAD",
  "PROJECT_LEAD",
  "HR",
  "ADMIN",
]);

/** The roles HR may manage. HR can't make or touch admins or other HR. */
const HR_MANAGED_ROLES: readonly Role[] = [
  "WORKER",
  "TEAM_LEAD",
  "PROJECT_LEAD",
];

/** Whether this role has the user-management page at all. */
export function canManageUsers(role: Role): boolean {
  return role === "ADMIN" || role === "HR";
}

/** The roles this role may create, give to someone and manage. */
export function manageableRoles(role: Role): readonly Role[] {
  if (role === "ADMIN") return ROLES;
  if (role === "HR") return HR_MANAGED_ROLES;
  return [];
}

/** The first page after login. HR doesn't see orders, so it starts at users. */
export function homePath(role: Role): string {
  return role === "HR" ? "/admin/users" : "/orders";
}

/** Whether this role sees the work: orders, vessels and planning. */
export function seesWork(role: Role): boolean {
  return role !== "HR";
}

/**
 * Whether this role sees the weekly planning (staffing requests and who is
 * on which vessel). That's for the leads and administrators; the API refuses
 * workers, who only see the vessels they're planned on.
 */
export function seesPlanning(role: Role): boolean {
  return role === "ADMIN" || role === "PROJECT_LEAD" || role === "TEAM_LEAD";
}

/**
 * Whether this role has the AI assistants page (personal access tokens for
 * MCP). A UX choice, not a permission: the API lets every role create
 * tokens, since a token carries only its owner's rights. But connecting an
 * AI client is desk work for the project lead; on the yard, workers and team
 * leads would only see one more menu item they never use.
 */
export function seesAiAssistants(role: Role): boolean {
  return role === "ADMIN" || role === "PROJECT_LEAD";
}
