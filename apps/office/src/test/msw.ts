import { HttpResponse } from "msw";
import { graphql, type GraphQLResponseBody } from "msw/graphql";
import { setupServer } from "msw/node";
import { GRAPHQL_URL } from "@/shared/api/api";
import type { ApiErrorCode } from "@/shared/api/api-error";

/**
 * Mock Service Worker for component tests: it intercepts the app's real
 * fetch calls, so a test runs request(), graphql-request and the error
 * mapping exactly as the app does, and only the API's answer is made up.
 *
 * Every test sets the answers it needs with `server.use(...)`; they are
 * reset after each test (setup.ts). A request without a handler fails the
 * test, so nothing reaches a real network by accident.
 */
export const server = setupServer();

/**
 * Handlers for the app's GraphQL endpoint. Pass the document itself, not
 * its name: `api.query(ME, () => …)` then types the mocked answer against
 * the query, so a mock with a field the query doesn't ask for won't compile.
 *
 * MSW matches by operation name, so the documents need one
 * (`query Me { … }`, not `query { … }`).
 */
export const api = graphql.link(GRAPHQL_URL);

/**
 * A GraphQL error as the API sends it (format-graphql-error.ts in
 * apps/api): HTTP 200, with the code in `extensions`.
 */
export function apiErrorResponse(
  code: ApiErrorCode | "INTERNAL_SERVER_ERROR",
  message = "Mocked API error",
  validationErrors?: string[],
) {
  // Typed as a GraphQL answer without data, so it fits any operation.
  return HttpResponse.json<GraphQLResponseBody<never>>({
    data: null,
    errors: [{ message, extensions: { code, validationErrors } }],
  });
}
