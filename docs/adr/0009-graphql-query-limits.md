# 9. Limit the size of one GraphQL operation with three simple rules

- **Status:** accepted
- **Date:** 2026-12-16
- **Issue:** #150

## Context

Nothing limited a request. With aliases a client can repeat the same expensive field many times in one call:

```graphql
{ a1: orders(take: 100) { history { photos { url } } }
  a2: orders(take: 100) { history { photos { url } } }
  # … dozens more }
```

Each copy costs database queries, and every `photos { url }` signs a storage URL. One request could cost hundreds of queries and thousands of signed URLs. Every logged-in user can send it, a worker included.

What the solution has to do:

- **Refuse before any resolver runs,** so a refused request costs nothing.
- **Never refuse a query the apps send.** The limits are several times the biggest real one.
- **Give the client a clear error** it can recognise: `BAD_REQUEST` with the limit in the message.
- **Stay easy to explain** (portfolio project): a reader should see why a number is what it is.

## Decision

**Three limits, checked by one GraphQL validation rule** (`src/graphql/query-limits.ts`, registered as Apollo's `validationRules`), per operation:

| Limit | Value | Stops |
|---|---|---|
| Root fields (aliases count) | 8 | The abuse above: the multiplier is the number of root fields |
| Depth (levels of fields) | 8 | Deeply nested queries |
| Fields in all (fragments counted where used) | 300 | Aliases hidden deeper in the tree, and fragments used many times |

- **The numbers come from measuring** the documents of web, office and the API's e2e tests: the biggest has depth 4, 3 root fields and 50 fields (the order detail). The limits are about 2×, 2.5× and 6× that. Seven aliases of the order detail (350 fields) are refused; six (300 fields) are not.
- **Counting fragments where they are used** is on purpose: that is what the server pays. The walk stops as soon as the field limit is passed, so a hostile query can't make the check expensive.
- **A refused operation answers `BAD_REQUEST`** (HTTP 400), with a message that names the limit and `extensions.limit` (`rootFields`, `depth` or `fields`). Apollo labels every validation error `GRAPHQL_VALIDATION_FAILED` and overwrites a code set in the rule, so the rule only sets `limit` and `formatGraphqlError` maps it to `BAD_REQUEST`. An ordinary invalid query (unknown field) keeps its code: that is a bug in the client, not an answer to react to.
- **Introspection is exempt,** so GraphiQL (development) and codegen keep working. Production has introspection off anyway.
- **Same limits for every role.** An admin's request costs the same.

## Alternatives considered

| Option | How | For | Against |
|---|---|---|---|
| **Three counting limits** (chosen) | As above | No dependency; three numbers anyone can read; refused before execution | Not proportional to real cost: a cheap field and an expensive one count the same |
| `graphql-query-complexity` | A cost per field, a budget per request | Closer to real cost; `take` can multiply the cost of a list | A cost has to be set and kept right for every field and argument; more to explain and to get wrong |
| `graphql-depth-limit` alone | Depth only | Tiny | Doesn't stop aliases, which is the problem |
| Persisted queries only | The server runs only known documents | Strongest | Every client needs a build step and a registry; much heavier than this app needs |
| Limit at the proxy (body size) | Max request size | Free | A short query can already be expensive; aliases are small |

## Consequences

- **A client query that needs more is split into several requests.** Raising a limit is a decision with a new measurement, not a fix for a refused query.
- **A new field adds to the 300**, so a very large new page query could one day need a look. `query-limits.spec.ts` and the e2e test `query-limits.e2e-spec.ts` (which sends a query shaped like the order detail) will show it.
- **Not covered:** the size of a single list (`take` is capped at 100, `ORDER_LIMITS.pageSize`), the number of requests per user (a rate limit would do that), and MCP, which doesn't use GraphQL.
