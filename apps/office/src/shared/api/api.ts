import { GraphQLClient } from "graphql-request";
import type { TadaDocumentNode } from "@hullops/graphql";
import { toApiError } from "./api-error";

/**
 * Talks to the HullOps GraphQL API.
 *
 * The browser only calls its own origin (ADR 0003): Vite's dev server, or a
 * rewrite on the host in production, forwards /graphql to the API. So there
 * is no API URL to configure and no CORS. graphql-request needs an absolute
 * URL (it calls `new URL(url)` without a base), hence the origin.
 *
 * There is no token here on purpose. The session is an httpOnly cookie the
 * API sets (features/session); the browser sends it with every same-origin
 * request, which is fetch's default (`credentials: "same-origin"`).
 * JavaScript never sees it.
 */
export const GRAPHQL_URL = new URL("/graphql", window.location.origin).href;

const client = new GraphQLClient(GRAPHQL_URL);

/**
 * Sends one GraphQL document to the API. Write documents with `graphql()`
 * from @hullops/graphql: the result and the variables are then typed from
 * the API's schema, and `pnpm typecheck` fails when the query no longer
 * matches it.
 *
 * Throws an ApiError (see api-error.ts), whatever went wrong.
 */
export async function request<Result, Variables>(
  document: TadaDocumentNode<Result, Variables>,
  // Same rule as apps/web's apiAsUser: variables are required only when the
  // query has a required one.
  ...[variables]: Record<string, never> extends Variables
    ? [variables?: Variables]
    : [variables: Variables]
): Promise<Result> {
  try {
    return await client.request<Result>(
      document,
      variables as Record<string, unknown> | undefined,
    );
  } catch (error) {
    throw toApiError(error);
  }
}
