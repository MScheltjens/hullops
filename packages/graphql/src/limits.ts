/**
 * The API's input limits, for clients: a form stops a too long text before
 * sending it, and shows the same limit the API enforces. They aren't in the
 * GraphQL schema, so they are copied here from apps/api/src/<domain>/
 * <domain>-limits.ts; limits.test.ts fails when a copy differs from the API.
 * ADR 0004 explains why a copy instead of an import.
 */

/** Longest text per field, in characters, and the largest page. */
export const ORDER_LIMITS = {
  title: 200,
  description: 2000,
  shipyard: 100,
  berth: 100,
  method: 100,
  surface: 100,
  protectedItem: 200,
  coatingProduct: 100,
  statusNote: 2000,
  comment: 4000,
  commentSource: 200,
  pageSize: 100,
} as const;

/** Photos on one status update. */
export const PHOTO_LIMITS = {
  perUpdate: 5,
  bytes: 10 * 1024 * 1024, // 10 MB
  mimeType: 100,
  types: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"],
} as const;

export const USER_LIMITS = {
  name: 100,
  email: 254,
  passwordMin: 8,
  passwordMax: 200,
} as const;

export const VESSEL_LIMITS = {
  name: 200,
  imoNumber: 7,
  vesselType: 100,
} as const;

export const STAFFING_LIMITS = {
  maxWorkers: 500,
  note: 2000,
  crewPerPlan: 200,
} as const;

export const ACCESS_TOKEN_LIMITS = {
  name: 100,
  perUser: 10,
} as const;
