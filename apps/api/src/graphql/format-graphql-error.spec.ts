import type { GraphQLFormattedError } from "graphql";
import { formatGraphqlError } from "./format-graphql-error";

// The shapes below were captured from real responses of this API.
const conflict: GraphQLFormattedError = {
  message: "A vessel with IMO number 9074729 already exists",
  path: ["createVessel"],
  extensions: {
    code: "INTERNAL_SERVER_ERROR",
    status: 409,
    stacktrace: ["ConflictException: ..."],
    originalError: {
      message: "A vessel with IMO number 9074729 already exists",
      error: "Conflict",
      statusCode: 409,
    },
  },
};

const validation: GraphQLFormattedError = {
  message: "Bad Request Exception",
  path: ["createVessel"],
  extensions: {
    code: "BAD_REQUEST",
    originalError: {
      message: [
        "imoNumber must be a valid 7-digit IMO number",
        "lengthM must be a positive number",
      ],
      error: "Bad Request",
      statusCode: 400,
    },
  },
};

const unexpected: GraphQLFormattedError = {
  message: "Can't reach database server at localhost:5432",
  path: ["vessels"],
  extensions: { code: "INTERNAL_SERVER_ERROR", stacktrace: ["Error: ..."] },
};

describe("formatGraphqlError", () => {
  it("turns an operation over a size limit into BAD_REQUEST, keeping the message", () => {
    // Apollo labels every validation error GRAPHQL_VALIDATION_FAILED.
    const tooBig: GraphQLFormattedError = {
      message:
        "Query has 9 root fields; the limit is 8. Split it into several requests.",
      extensions: { code: "GRAPHQL_VALIDATION_FAILED", limit: "rootFields" },
    };

    expect(formatGraphqlError(tooBig, true)).toEqual({
      message: tooBig.message,
      extensions: { code: "BAD_REQUEST", limit: "rootFields" },
    });
  });

  it("leaves other validation errors (a query that doesn't match the schema) alone", () => {
    const unknownField: GraphQLFormattedError = {
      message: 'Cannot query field "nope" on type "Query".',
      extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
    };

    expect(formatGraphqlError(unknownField, true)).toEqual(unknownField);
  });

  it("gives an HTTP exception the code for its status", () => {
    const result = formatGraphqlError(conflict, false);
    expect(result.message).toBe(conflict.message);
    expect(result.extensions?.code).toBe("CONFLICT");
    expect(result.extensions).not.toHaveProperty("originalError");
  });

  it("gives a 429 the code TOO_MANY_REQUESTS", () => {
    const tooMany: GraphQLFormattedError = {
      message: "Too many login attempts. Please try again later.",
      path: ["login"],
      extensions: {
        code: "INTERNAL_SERVER_ERROR",
        originalError: {
          message: "Too many login attempts. Please try again later.",
          statusCode: 429,
        },
      },
    };
    const result = formatGraphqlError(tooMany, true);
    expect(result.extensions?.code).toBe("TOO_MANY_REQUESTS");
    // Not reduced to "Internal server error": it is an answer, not a bug.
    expect(result.message).toBe(tooMany.message);
  });

  it("keeps the existing code for a status without a mapping", () => {
    const teapot: GraphQLFormattedError = {
      message: "I'm a teapot",
      extensions: {
        code: "IM_A_TEAPOT",
        originalError: { message: "I'm a teapot", statusCode: 418 },
      },
    };
    expect(formatGraphqlError(teapot, false).extensions?.code).toBe(
      "IM_A_TEAPOT",
    );
  });

  it("lists validation failures under validationErrors", () => {
    const result = formatGraphqlError(validation, false);
    expect(result.message).toBe("Validation failed");
    expect(result.extensions).toMatchObject({
      code: "BAD_REQUEST",
      validationErrors: [
        "imoNumber must be a valid 7-digit IMO number",
        "lengthM must be a positive number",
      ],
    });
    expect(result.extensions).not.toHaveProperty("originalError");
  });

  it("passes unexpected errors through outside production", () => {
    expect(formatGraphqlError(unexpected, false)).toEqual(unexpected);
  });

  it("hides the details of unexpected errors in production", () => {
    expect(formatGraphqlError(unexpected, true)).toEqual({
      message: "Internal server error",
      path: ["vessels"],
      locations: undefined,
      extensions: { code: "INTERNAL_SERVER_ERROR" },
    });
  });

  it("leaves GraphQL validation errors alone, even in production", () => {
    const invalidQuery: GraphQLFormattedError = {
      message: 'Cannot query field "nope" on type "Vessel".',
      extensions: { code: "GRAPHQL_VALIDATION_FAILED" },
    };
    expect(formatGraphqlError(invalidQuery, true)).toEqual(invalidQuery);
  });
});
