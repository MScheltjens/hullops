import "server-only";
import { print, type TadaDocumentNode } from "@hullops/graphql";
import { parseApiUrl } from "../api-url";

/**
 * Talks to the HullOps GraphQL API. Server-only: requests carry the user's
 * token, which never reaches the browser.
 */

// Checked when the server starts, so a mistyped setting fails loudly with a
// clear message instead of as "server can't be reached" at login.
const API_URL = parseApiUrl(process.env.API_URL);

/** An error returned by the API, with its machine-readable code. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** e.g. UNAUTHENTICATED, FORBIDDEN, BAD_REQUEST (see the API README). */
    readonly code: string,
    /** Each failed rule, for BAD_REQUEST validation errors. */
    readonly validationErrors: string[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface GraphqlResponse<T> {
  data?: T;
  errors?: {
    message: string;
    extensions?: { code?: string; validationErrors?: string[] };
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
): Promise<Result>;
/** @deprecated A plain query string is untyped; use graphql() (#82). */
export async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
  token?: string,
): Promise<T>;
export async function graphqlRequest(
  document: TadaDocumentNode<unknown, unknown> | string,
  variables: unknown = {},
  token?: string,
): Promise<unknown> {
  const query = typeof document === "string" ? document : print(document);
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
      error.extensions?.code ?? "UNKNOWN",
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
