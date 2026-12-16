import "server-only";
import {
  isApiErrorCode,
  print,
  type ApiErrorCode,
  type ApiErrorExtensions,
  type TadaDocumentNode,
} from "@hullops/graphql";
import { parseApiUrl } from "@/lib/api-url";

/**
 * Talks to the HullOps GraphQL API. Server-only: requests carry the user's
 * token, which never reaches the browser.
 */

// Checked when the server starts, so a mistyped setting fails loudly with a
// clear message instead of as "server can't be reached" at login.
const API_URL = parseApiUrl(process.env.API_URL);

/**
 * What a failed request can be: one of the API's codes (the contract in
 * @hullops/graphql), or UNKNOWN for anything else (no code, a code the
 * contract doesn't list, a response that isn't GraphQL).
 */
export type ErrorCode = ApiErrorCode | "UNKNOWN";

/** An error returned by the API, with its machine-readable code. */
export class ApiError extends Error {
  /** React to this, never to the message (English, for developers). */
  readonly code: ErrorCode;
  /** Each failed rule, for BAD_REQUEST validation errors. */
  readonly validationErrors: string[];

  // Fields assigned by hand, not as constructor parameter properties: those
  // generate code, which erasableSyntaxOnly (@hullops/tsconfig) forbids.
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

interface RequestOptions {
  /** The address of the visitor this request is made for. */
  clientIp?: string;
}

interface GraphqlResponse<T> {
  data?: T;
  errors?: {
    message: string;
    extensions?: ApiErrorExtensions;
  }[];
}

/**
 * Sends one GraphQL document to the API. Write documents with `graphql()`
 * from @hullops/graphql: the result and the variables are then typed from
 * the API's schema, and `pnpm typecheck` fails when the query no longer
 * matches it.
 */
export async function graphqlRequest<Result, Variables>(
  document: TadaDocumentNode<Result, Variables>,
  variables: Variables,
  token?: string,
  options?: RequestOptions,
): Promise<Result>;
export async function graphqlRequest(
  document: TadaDocumentNode<unknown, unknown>,
  variables: unknown,
  token?: string,
  options: RequestOptions = {},
): Promise<unknown> {
  const query = print(document);
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // The API runs its login rate limit per visitor address, but it only
      // sees this server's. See lib/client-ip.ts.
      ...(options.clientIp ? { "X-Forwarded-For": options.clientIp } : {}),
    },
    body: JSON.stringify({ query, variables }),
    // Data is per user and changes constantly; never cache it.
    cache: "no-store",
  });

  const body = (await response.json()) as GraphqlResponse<unknown>;
  const [error] = body.errors ?? [];
  if (error) {
    throw new ApiError(
      error.message,
      isApiErrorCode(error.extensions?.code)
        ? error.extensions.code
        : "UNKNOWN",
      error.extensions?.validationErrors,
    );
  }
  if (!body.data) {
    throw new ApiError(
      `Unexpected API response (${response.status})`,
      "UNKNOWN",
    );
  }
  return body.data;
}
