/**
 * Errors from the API, in one shape the pages can act on.
 *
 * The API puts a machine-readable code on every GraphQL error
 * (`extensions.code`, see apps/api/src/graphql/format-graphql-error.ts). The
 * office app reacts to the code, never to the message, which is English and
 * meant for developers.
 */

/**
 * The codes the app reacts to. Anything else becomes UNKNOWN.
 *
 * - UNAUTHENTICATED: no valid session; back to the login page (#92).
 * - FORBIDDEN: logged in, but this role may not do this.
 * - BAD_REQUEST: the input broke a rule; the rules are in `validationErrors`.
 * - UNKNOWN: network down, the API unreachable, or a code the app doesn't know.
 *
 * One list for both uses: at runtime, to check a code the API sent; as a
 * type (ApiErrorCode, derived below), so a misspelled code doesn't compile.
 * Same pattern as the enum value lists in @hullops/graphql.
 */
export const API_ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "BAD_REQUEST",
  "UNKNOWN",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** An error from the API (or from trying to reach it), with its code. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** Each failed rule, for BAD_REQUEST validation errors. */
  readonly validationErrors: string[];

  // Fields assigned by hand rather than as constructor parameter properties
  // (`readonly code` in the parameter list): tsconfig has erasableSyntaxOnly,
  // which allows only TypeScript that can be stripped without generating code.
  constructor(
    message: string,
    code: ApiErrorCode,
    validationErrors: string[] = [],
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.validationErrors = validationErrors;
  }
}

/**
 * Turns whatever a request threw into an ApiError.
 *
 * TODO(#91, step 3): map the cases below. Until then everything is UNKNOWN.
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const message = error instanceof Error ? error.message : String(error);
  return new ApiError(message, "UNKNOWN");
}
