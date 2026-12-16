/**
 * The codes the API puts in `extensions.code` that clients may rely on and
 * branch on. No imports, so @hullops/graphql can compare its copy with this
 * list in a test (packages/graphql/src/errors.test.ts), as with the limits.
 *
 * - BAD_REQUEST: the input broke a validation rule; each failed rule is in
 *   `extensions.validationErrors`.
 * - BAD_USER_INPUT: a variable doesn't fit the schema (Apollo), e.g. an
 *   unknown enum value.
 * - UNAUTHENTICATED: no valid token or session.
 * - FORBIDDEN: logged in, but this role may not do this.
 * - NOT_FOUND: the thing doesn't exist (or is out of sight; see
 *   vessel-scope.ts).
 * - CONFLICT: it would clash with existing data, e.g. a duplicate IMO number.
 * - TOO_MANY_REQUESTS: too many login attempts from this address or for this
 *   email; try again later (see auth/login-rate-limiter.ts).
 * - INTERNAL_SERVER_ERROR: something unexpected; in production without
 *   details.
 *
 * Anything else (e.g. GRAPHQL_VALIDATION_FAILED for a query that doesn't
 * match the schema) is a bug in the client, not an answer to react to.
 */
export const API_ERROR_CODES = [
  "BAD_REQUEST",
  "BAD_USER_INPUT",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "TOO_MANY_REQUESTS",
  "INTERNAL_SERVER_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
