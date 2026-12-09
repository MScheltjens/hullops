import { isApiErrorCode, type ApiErrorCode } from "@hullops/graphql";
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
 * What a failed request can be: one of the API's codes, or UNKNOWN.
 *
 * The API's codes are the contract in @hullops/graphql (API_ERROR_CODES):
 * UNAUTHENTICATED (back to the login page), FORBIDDEN, BAD_REQUEST (the
 * failed rules are in `validationErrors`), BAD_USER_INPUT, NOT_FOUND,
 * CONFLICT and INTERNAL_SERVER_ERROR. UNKNOWN is this app's own: the
 * network is down, the API is unreachable, or the answer has no code the
 * contract knows.
 *
 * A type, so a misspelled code doesn't compile.
 */
export type ErrorCode = ApiErrorCode | "UNKNOWN";

/** An error from the API (or from trying to reach it), with its code. */
export class ApiError extends Error {
  readonly code: ErrorCode;
  /** Each failed rule, for BAD_REQUEST validation errors. */
  readonly validationErrors: string[];

  // Fields assigned by hand rather than as constructor parameter properties
  // (`readonly code` in the parameter list): tsconfig has erasableSyntaxOnly,
  // which allows only TypeScript that can be stripped without generating code.
  constructor(
    message: string,
    code: ErrorCode,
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
 *   ClientError. The first error's code and message are kept; a code the
 *   contract doesn't list becomes UNKNOWN.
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

/** The response is JSON from outside the app, so its shape is checked. */
function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}
