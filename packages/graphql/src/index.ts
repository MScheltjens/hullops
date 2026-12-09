import { initGraphQLTada } from "gql.tada";
import type { introspection } from "./graphql-env";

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

/**
 * The TypeScript type of an input object (or enum) in the schema, by its
 * name: `InputOf<"CreateVesselInput">`. For code that builds a mutation's
 * input away from the document, such as a form's input builder.
 */
export type InputOf<Name extends string> = ReturnType<
  typeof graphql.scalar<Name>
>;

export type {
  FragmentOf,
  ResultOf,
  TadaDocumentNode,
  VariablesOf,
} from "gql.tada";
export { readFragment } from "gql.tada";
// Turns a document back into the query string sent over HTTP.
export { print } from "@0no-co/graphql.web";

export * from "./enums";
export { inDisplayOrder } from "./display-order";
export * from "./limits";
export * from "./errors";
