import {
  GraphQLError,
  Kind,
  type FragmentDefinitionNode,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from "graphql";

/**
 * How big one GraphQL operation may be. Nothing else bounds a request: with
 * aliases a client can repeat `orders(take: 100) { history { photos { url } } }`
 * dozens of times in one call, which costs hundreds of database queries and
 * thousands of signed URLs. Decision and numbers: docs/adr/0009-graphql-query-limits.md.
 *
 * The numbers are several times the biggest query web and office send (depth
 * 4, 3 root fields, 50 fields in all; see the ADR). Raising one is a
 * decision, not a fix for a refused query.
 */
export const QUERY_LIMITS = {
  /** Levels of fields, counted from the operation's root. */
  depth: 8,
  /** Fields directly under `query`/`mutation`: this is what aliases multiply. */
  rootFields: 8,
  /** All fields of the operation, fragments counted at every place they're used. */
  fields: 300,
} as const;

/** What an operation measures, stopping early once a limit is passed. */
export interface QuerySize {
  depth: number;
  rootFields: number;
  fields: number;
}

/**
 * Measures an operation. Fragment spreads are expanded where they are used,
 * so a fragment used ten times counts ten times, which is what it costs.
 * A cycle of fragments (a different validation rule rejects it) is skipped.
 */
export function measureOperation(
  operation: OperationDefinitionNode,
  fragments: Record<string, FragmentDefinitionNode>,
  limits: { fields: number } = QUERY_LIMITS,
): QuerySize {
  const size: QuerySize = { depth: 0, rootFields: 0, fields: 0 };

  const visit = (
    selectionSet: SelectionSetNode,
    depth: number,
    inFragments: string[],
  ): void => {
    for (const selection of selectionSet.selections) {
      // Stop walking once the field limit is passed: the answer is "too big"
      // either way, and a hostile query can expand to far more than that.
      if (size.fields > limits.fields) return;
      if (selection.kind === Kind.FIELD) {
        size.fields += 1;
        size.depth = Math.max(size.depth, depth);
        if (depth === 1) size.rootFields += 1;
        if (selection.selectionSet) {
          visit(selection.selectionSet, depth + 1, inFragments);
        }
      } else if (selection.kind === Kind.INLINE_FRAGMENT) {
        visit(selection.selectionSet, depth, inFragments);
      } else {
        const name = selection.name.value;
        const fragment = fragments[name];
        if (fragment && !inFragments.includes(name)) {
          visit(fragment.selectionSet, depth, [...inFragments, name]);
        }
      }
    }
  };

  visit(operation.selectionSet, 1, []);
  return size;
}

/** Whether the operation only asks for the schema (GraphiQL, codegen). */
function isIntrospection(operation: OperationDefinitionNode): boolean {
  return operation.selectionSet.selections.every(
    (selection) =>
      selection.kind === Kind.FIELD && selection.name.value.startsWith("__"),
  );
}

/** The first limit an operation breaks: which one, and a message for the client. */
export function describeBreach(
  size: QuerySize,
  limits: typeof QUERY_LIMITS = QUERY_LIMITS,
): { limit: keyof typeof QUERY_LIMITS; message: string } | undefined {
  if (size.rootFields > limits.rootFields) {
    return {
      limit: "rootFields",
      message: `Query has ${size.rootFields} root fields; the limit is ${limits.rootFields}. Split it into several requests.`,
    };
  }
  if (size.depth > limits.depth) {
    return {
      limit: "depth",
      message: `Query is ${size.depth} levels deep; the limit is ${limits.depth}.`,
    };
  }
  if (size.fields > limits.fields) {
    return {
      limit: "fields",
      message: `Query selects more than ${limits.fields} fields; the limit is ${limits.fields}.`,
    };
  }
  return undefined;
}

/**
 * Apollo `validationRules` entry. A refused operation is answered with
 * `BAD_REQUEST` (see formatGraphqlError) and a message that names the limit, before any resolver runs.
 */
export const queryLimitsRule: ValidationRule = (context: ValidationContext) => {
  const fragments: Record<string, FragmentDefinitionNode> = {};
  for (const definition of context.getDocument().definitions) {
    if (definition.kind === Kind.FRAGMENT_DEFINITION) {
      fragments[definition.name.value] = definition;
    }
  }
  return {
    OperationDefinition(operation) {
      if (isIntrospection(operation)) return;
      const breach = describeBreach(measureOperation(operation, fragments));
      if (breach) {
        context.reportError(
          new GraphQLError(breach.message, {
            nodes: operation,
            // Apollo replaces `code` of a validation error with
            // GRAPHQL_VALIDATION_FAILED, so the rule only marks which limit
            // it was; formatGraphqlError turns that into BAD_REQUEST.
            extensions: { limit: breach.limit },
          }),
        );
      }
    },
  };
};
