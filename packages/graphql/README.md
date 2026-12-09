# @hullops/graphql

The contract between the [HullOps](../../README.md) API and its clients (`apps/web`, and `apps/office` from #91): typed GraphQL documents, the schema's enums, and the input limits. It reads only the API's generated schema, [`apps/api/src/schema.gql`](../../apps/api/src/schema.gql). Why it is built this way: [ADR 0004](../../docs/adr/0004-shared-graphql-contract.md).

## What it exports

```ts
import {
  graphql,
  type ResultOf,
  type InputOf,
  SERVICE_TYPE_VALUES,
  type OrderStatus,
  inDisplayOrder,
  ORDER_LIMITS,
} from "@hullops/graphql";
```

| Export                                                                                                   | What for                                                                                                              |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `graphql()`                                                                                              | Writes a query or mutation. Its result and variables are typed from the schema ([gql.tada](https://gql-tada.0no.co)). |
| `ResultOf`, `VariablesOf`, `TadaDocumentNode`                                                            | The types of a document, e.g. `ResultOf<typeof ORDERS>["orders"][number]`.                                            |
| `InputOf<"CreateVesselInput">`                                                                           | The type of a schema input (or enum) by name, for code that builds an input away from the query.                      |
| `print`                                                                                                  | Turns a document into the query string sent over HTTP.                                                                |
| `ServiceType`, `SERVICE_TYPE_VALUES`, …                                                                  | Every enum of the schema, as a type and as a list of its values (alphabetical).                                       |
| `inDisplayOrder<T>()([…])`                                                                               | A list of an enum's values in an order you choose. Typecheck fails when it misses a value.                            |
| `ORDER_LIMITS`, `PHOTO_LIMITS`, `USER_LIMITS`, `VESSEL_LIMITS`, `STAFFING_LIMITS`, `ACCESS_TOKEN_LIMITS` | The API's input limits, e.g. for `maxLength`.                                                                         |
| `ApiErrorCode`, `API_ERROR_CODES`, `isApiErrorCode()`, `ApiErrorExtensions`                              | The codes in a GraphQL error's `extensions.code` that clients may branch on, and a check for a code from a response.  |

```ts
const VESSELS = graphql(`
  query {
    vessels {
      id
      name
      teamLead {
        name
      }
    }
  }
`);
type Vessel = ResultOf<typeof VESSELS>["vessels"][number];
// { id: string; name: string; teamLead: { name: string } | null }

const STATUS_FLOW = inDisplayOrder<OrderStatus>()([
  "PLANNED",
  "IN_PROGRESS",
  "DONE",
]);
```

## Using it in an app

1. Add `"@hullops/graphql": "workspace:*"` to the app's dependencies, and `gql.tada` to its devDependencies.
2. Add the editor plugin to the tsconfig that compiles the app's `src/`, pointing at the same files. That is `tsconfig.json` in `apps/web`, but `tsconfig.app.json` in `apps/office`: there `tsconfig.json` only lists project references and has no `compilerOptions` of its own.

   ```jsonc
   "plugins": [{
     "name": "gql.tada/ts-plugin",
     "schema": "../../apps/api/src/schema.gql",
     "tadaOutputLocation": "../../packages/graphql/src/graphql-env.d.ts"
   }]
   ```

3. Add `gql.tada check` to the app's `typecheck` script (with `--tsconfig tsconfig.app.json` when the plugin isn't in `tsconfig.json`). It fails on a query that doesn't match the schema. `tsc` can't do this: it skips editor plugins, so a query with a field the schema doesn't have still compiles.
4. Next.js only: `transpilePackages: ["@hullops/graphql"]` in `next.config.ts`, because the package ships TypeScript source.

## When the API changes

| Change                                       | What to do                                                                                                                                            |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema (a field, an argument, an enum value) | Start the API or run its tests, so `schema.gql` is rewritten; then `pnpm --filter @hullops/graphql generate`, and commit both. CI fails if you don't. |
| An input limit                               | Change the API's `src/<domain>/<domain>-limits.ts` and [`src/limits.ts`](src/limits.ts) here. `limits.test.ts` fails until they match.                |
| An error code                                | Change the API's `src/graphql/error-codes.ts` and [`src/errors.ts`](src/errors.ts) here. `errors.test.ts` fails until they match.                     |

## Files

| File                   |                                                                               |
| ---------------------- | ----------------------------------------------------------------------------- |
| `src/index.ts`         | `graphql()`, set up with the schema and the `DateTime` scalar (an ISO string) |
| `src/graphql-env.d.ts` | Generated by `gql.tada generate-output`. Don't edit.                          |
| `src/enums.ts`         | Generated by `scripts/generate-enums.ts`. Don't edit.                         |
| `src/display-order.ts` | `inDisplayOrder()`                                                            |
| `src/limits.ts`        | The copy of the API's limits; `limits.test.ts` compares them                  |
| `src/errors.ts`        | The copy of the API's error codes; `errors.test.ts` compares them             |

## Commands

```bash
pnpm generate      # graphql-env.d.ts and enums.ts from the schema
pnpm typecheck
pnpm lint          # oxlint --type-aware
pnpm format        # Prettier (pnpm format:check only checks)
pnpm test          # Vitest: the enum generator, inDisplayOrder, the limits
```
