import type { Prisma } from "../generated/prisma/client";

/**
 * Sorting the order list on a column the client picks.
 *
 * Plain objects instead of TypeScript enums: `enum` generates code, which
 * erasableSyntaxOnly (@hullops/tsconfig) forbids. Prisma's generated enums
 * have the same shape, so registerEnumType and @IsEnum take both alike.
 */
export const OrderSortField = {
  DUE_DATE: "DUE_DATE",
  VESSEL: "VESSEL",
  STATUS: "STATUS",
  CREATED_AT: "CREATED_AT",
} as const;
export type OrderSortField =
  (typeof OrderSortField)[keyof typeof OrderSortField];

export const SortDirection = { ASC: "ASC", DESC: "DESC" } as const;
export type SortDirection = (typeof SortDirection)[keyof typeof SortDirection];

export interface OrderSort {
  field: OrderSortField;
  direction: SortDirection;
}

type OrderBy = Prisma.OrderOrderByWithRelationInput;

/**
 * The Prisma column for each sort field. `satisfies Record<…>` makes a new
 * field in OrderSortField fail to compile until it has a column here.
 */
const SORT_COLUMNS = {
  DUE_DATE: (direction) => ({ dueDate: direction }),
  VESSEL: (direction) => ({ vessel: { name: direction } }),
  // Postgres sorts an enum in the order it is declared (PLANNED,
  // IN_PROGRESS, DONE), so this follows the status flow, not the alphabet.
  STATUS: (direction) => ({ status: direction }),
  CREATED_AT: (direction) => ({ createdAt: direction }),
} satisfies Record<OrderSortField, (direction: Prisma.SortOrder) => OrderBy>;

/**
 * The `orderBy` for a sort the client chose. Two tie-breakers follow the
 * chosen column, always in the same direction:
 *
 * - the due date, so orders with the same vessel or status show the most
 *   urgent first;
 * - the id, so the order is total. Without a unique last key, rows that tie
 *   can come back in a different order on each query, and paging with
 *   skip/take would then show an order twice or never.
 */
export function buildOrderBy(sort: OrderSort): OrderBy[] {
  const direction = sort.direction === SortDirection.DESC ? "desc" : "asc";
  const orderBy: OrderBy[] = [SORT_COLUMNS[sort.field](direction)];
  if (sort.field !== OrderSortField.DUE_DATE) orderBy.push({ dueDate: "asc" });
  orderBy.push({ id: "asc" });
  return orderBy;
}
