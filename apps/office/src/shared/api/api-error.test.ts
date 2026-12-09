import { ClientError, type GraphQLResponse } from "graphql-request";
import { describe, expect, it } from "vitest";
import { ApiError, toApiError } from "./api-error";

/** What graphql-request throws when the API answers with errors. */
function clientError(
  errors: GraphQLResponse["errors"],
  status = 200,
): ClientError {
  return new ClientError(
    { errors, status, headers: new Headers(), body: "" },
    { query: "query { me { id } }" },
  );
}

/** A GraphQL error as the API formats it (format-graphql-error.ts). */
function apiError(message: string, extensions: Record<string, unknown>) {
  // graphql-request types `errors` as graphql-js GraphQLError instances; over
  // the wire they are plain objects, which is what the API really sends.
  return { message, extensions } as unknown as NonNullable<
    GraphQLResponse["errors"]
  >[number];
}

describe("toApiError", () => {
  it.each(["UNAUTHENTICATED", "FORBIDDEN"] as const)(
    "keeps the API's %s code and message",
    (code) => {
      const error = toApiError(
        clientError([apiError("Not allowed", { code })]),
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(error.code).toBe(code);
      expect(error.message).toBe("Not allowed");
      expect(error.validationErrors).toEqual([]);
    },
  );

  it("keeps the failed rules of a BAD_REQUEST", () => {
    const error = toApiError(
      clientError([
        apiError("Validation failed", {
          code: "BAD_REQUEST",
          validationErrors: [
            "title must be shorter than or equal to 120 characters",
          ],
        }),
      ]),
    );

    expect(error.code).toBe("BAD_REQUEST");
    expect(error.validationErrors).toEqual([
      "title must be shorter than or equal to 120 characters",
    ]);
  });

  it("ignores validationErrors that are not a list of strings", () => {
    const error = toApiError(
      clientError([
        apiError("Validation failed", {
          code: "BAD_REQUEST",
          validationErrors: [{ field: "title" }],
        }),
      ]),
    );

    expect(error.validationErrors).toEqual([]);
  });

  it.each(["NOT_FOUND", "CONFLICT", "INTERNAL_SERVER_ERROR"] as const)(
    "keeps the contract's %s code",
    (code) => {
      expect(toApiError(clientError([apiError("No", { code })])).code).toBe(
        code,
      );
    },
  );

  it("turns a code outside the API's contract into UNKNOWN", () => {
    const error = toApiError(
      clientError([
        apiError("Cannot query field", { code: "GRAPHQL_VALIDATION_FAILED" }),
      ]),
    );

    expect(error.code).toBe("UNKNOWN");
    expect(error.message).toBe("Cannot query field");
  });

  it("turns a GraphQL error without a code into UNKNOWN", () => {
    const error = toApiError(clientError([apiError("Oops", {})]));

    expect(error.code).toBe("UNKNOWN");
  });

  it("turns a response that isn't GraphQL (e.g. a 502 from the proxy) into UNKNOWN", () => {
    const error = toApiError(clientError(undefined, 502));

    expect(error.code).toBe("UNKNOWN");
    expect(error.message).toBe("Unexpected API response (502)");
  });

  it("turns a network failure into UNKNOWN", () => {
    const error = toApiError(new TypeError("Failed to fetch"));

    expect(error.code).toBe("UNKNOWN");
    expect(error.message).toBe("Failed to fetch");
  });

  it("returns an ApiError unchanged", () => {
    const original = new ApiError("Not allowed", "FORBIDDEN");

    expect(toApiError(original)).toBe(original);
  });
});
