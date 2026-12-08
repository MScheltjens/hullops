/**
 * A list of every value of an enum, in an order you choose: the status flow,
 * or materials as the form shows them. The generated *_VALUES lists are
 * alphabetical, and their order means nothing.
 *
 * The compiler checks the list is complete. When the API adds a value, every
 * list that misses it fails `pnpm typecheck` with `{ missing: "NEW_VALUE" }`,
 * instead of the new value silently never showing up in the UI.
 *
 *   const STATUS_FLOW = inDisplayOrder<OrderStatus>()(["PLANNED", "IN_PROGRESS", "DONE"]);
 *
 * Two calls, because TypeScript can't take the enum type explicitly and
 * infer the list's exact type in the same call.
 */
export function inDisplayOrder<T extends string>() {
  return <const L extends readonly T[]>(
    list: L &
      ([Exclude<T, L[number]>] extends [never]
        ? unknown
        : { missing: Exclude<T, L[number]> }),
  ): L => list;
}
