import { initGraphQLTada } from "gql.tada";
import type { introspection } from "./graphql-env.d.ts";

/**
 * Writes a typed GraphQL document. The query is checked against the API's
 * schema, and the result and variable types are inferred from it:
 *
 *   const VesselsQuery = graphql(`query Vessels { vessels { id name } }`);
 *   type Vessels = ResultOf<typeof VesselsQuery>; // { vessels: { id: string; name: string }[] }
 *
 * `introspection` comes from src/graphql-env.d.ts, which `pnpm generate`
 * writes from apps/api/src/schema.gql.
 */
export const graphql = initGraphQLTada<{
  introspection: introspection;
  scalars: {
    // Sent as an ISO string such as "2026-12-08T09:00:00.000Z".
    DateTime: string;
  };
}>();

export type {
  FragmentOf,
  ResultOf,
  TadaDocumentNode,
  VariablesOf,
} from "gql.tada";
export { readFragment } from "gql.tada";
// Turns a document back into the query string sent over HTTP.
export { print } from "@0no-co/graphql.web";

export * from "./enums.ts";
export { inDisplayOrder } from "./display-order.ts";
export * from "./limits.ts";
