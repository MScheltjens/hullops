import { ClientError } from "graphql-request";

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
 * Turns whatever a request threw into an ApiError:
 *
 * - The API answered with GraphQL errors: graphql-request throws a
 *   ClientError. The first error's code and message are kept; a code the app
 *   doesn't know (e.g. INTERNAL_SERVER_ERROR) becomes UNKNOWN.
 * - A ClientError without GraphQL errors: something other than the API
 *   answered, e.g. a 502 page from the proxy. UNKNOWN, with the status.
 * - Anything else (fetch's "Failed to fetch" when the network is down, a bug):
 *   UNKNOWN, with its message.
 *
 * Only the first GraphQL error is used: the API sends one per request, and
 * the pages show one message.
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof ClientError) {
    const [first] = error.response.errors ?? [];
    if (!first) {
      // ClientError's own message embeds the whole request and response as
      // JSON: too much for a log line, and never something to show.
      return new ApiError(
        `Unexpected API response (${error.response.status})`,
        "UNKNOWN",
      );
    }
    const { code, validationErrors } = first.extensions ?? {};
    return new ApiError(
      first.message,
      isApiErrorCode(code) ? code : "UNKNOWN",
      isStringArray(validationErrors) ? validationErrors : [],
    );
  }

  const message = error instanceof Error ? error.message : String(error);
  return new ApiError(message, "UNKNOWN");
}

/**
 * Whether a value from the response is one of the codes the app knows.
 * `some` instead of `includes`: `includes` on this tuple only accepts the
 * four codes, so it would need a cast for a value that might be anything.
 */
function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return API_ERROR_CODES.some((code) => code === value);
}

/** The response is JSON from outside the app, so its shape is checked. */
function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}
