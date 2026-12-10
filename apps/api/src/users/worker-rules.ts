import type { Role } from "../generated/prisma/client";

/**
 * Who may be planned to do the work on a vessel: active workers. Team leads
 * have their vessels through `Vessel.teamLead`, and project leads, HR and
 * administrators don't work on the vessels. A deactivated user can't log in,
 * so putting one on a team would leave work nobody can report on.
 *
 * Used wherever people are put on a team or a plan: orders, staffing and the
 * crew plan.
 */
export function isActiveWorker(user: { role: Role; active: boolean }): boolean {
  return user.role === "WORKER" && user.active;
}

/** One message per user who can't be planned, empty when everyone can. */
export function notActiveWorkerMessages(
  users: readonly { name: string; role: Role; active: boolean }[],
): string[] {
  return users
    .filter((user) => !isActiveWorker(user))
    .map((user) => `${user.name} is not an active worker`);
}
