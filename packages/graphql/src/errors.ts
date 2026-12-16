/**
 * The error codes of the API's contract: what a client finds in a GraphQL
 * error's `extensions.code` and may branch on. A copy of
 * apps/api/src/graphql/error-codes.ts, which defines and documents them;
 * errors.test.ts fails until both match. Change both.
 *
 * Clients react to the code, never to the message, which is English and
 * meant for developers.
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

/** What the API puts in a GraphQL error's `extensions`. */
export type ApiErrorExtensions = {
  code?: string;
  /** Each failed validation rule, on BAD_REQUEST. */
  validationErrors?: string[];
};

/**
 * Whether a value from a response is one of the contract's codes. A client
 * turns anything else (a missing code, a proxy's 502 page, a code from a
 * newer API) into its own "unknown" case.
 *
 * `some` instead of `includes`: `includes` on this tuple only accepts its
 * own members, so it would need a cast for a value that might be anything.
 */
export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return API_ERROR_CODES.some((code) => code === value);
}
