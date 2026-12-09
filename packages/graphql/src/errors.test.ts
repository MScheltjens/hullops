import { describe, expect, it } from "vitest";
// The API's own list. The file has no imports, so loading it here doesn't
// pull in Nest.
import { API_ERROR_CODES as apiCodes } from "../../../apps/api/src/graphql/error-codes.ts";
import { API_ERROR_CODES, isApiErrorCode } from "./errors";

describe("API_ERROR_CODES", () => {
  // When this fails, the API changed its codes: copy them into src/errors.ts.
  it("matches the API's list", () => {
    expect(API_ERROR_CODES).toEqual(apiCodes);
  });
});

describe("isApiErrorCode", () => {
  it("accepts the contract's codes", () => {
    for (const code of API_ERROR_CODES) expect(isApiErrorCode(code)).toBe(true);
  });

  it.each([undefined, null, 42, "", "forbidden", "GRAPHQL_VALIDATION_FAILED"])(
    "rejects %p",
    (value) => {
      expect(isApiErrorCode(value)).toBe(false);
    },
  );
});
