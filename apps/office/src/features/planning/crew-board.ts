/**
 * The planning board as plain functions: which workers stand in which
 * column, and what the plan looks like after a move. The API decides what is
 * allowed; these only shape the screen and the optimistic update.
 */

export type Person = { id: string; name: string };

/** One row of the API's `crewPlan`: a worker on a vessel for the week. */
export type PlanRow = { user: Person; vessel: Person };

export type BoardColumn = { vessel: Person; crew: Person[] };

export type Board = {
  /** Workers on no vessel this week. */
  unplanned: Person[];
  /** One column per vessel, in the order the vessels were given. */
  columns: BoardColumn[];
};

const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);

/**
 * Sorts the workers into the board's columns. A planned worker who is not in
 * `workers` (deactivated since) stays on his vessel, so the plan never hides
 * someone it still holds.
 */
export function buildBoard(
  workers: Person[],
  vessels: Person[],
  plan: PlanRow[],
): Board {
  const plannedIds = new Set(plan.map((row) => row.user.id));
  return {
    unplanned: workers
      .filter((worker) => !plannedIds.has(worker.id))
      .sort(byName),
    columns: vessels.map((vessel) => ({
      vessel,
      crew: plan
        .filter((row) => row.vessel.id === vessel.id)
        .map((row) => row.user)
        .sort(byName),
    })),
  };
}

/**
 * The plan after putting `worker` on `vessel`, or off the plan with `null`.
 * A worker is on one vessel per week, so planning him again replaces his old
 * row, as the API's `planCrewMembers` does. Returns a new array: this is
 * the optimistic guess, and the old plan is kept for the rollback.
 */
export function moveWorker(
  plan: PlanRow[],
  worker: Person,
  vessel: Person | null,
): PlanRow[] {
  const others = plan.filter((row) => row.user.id !== worker.id);
  return vessel ? [...others, { user: worker, vessel }] : others;
}
