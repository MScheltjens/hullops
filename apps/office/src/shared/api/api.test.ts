import { graphql } from "@hullops/graphql";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { api, apiErrorResponse, server } from "@/test/msw";
import { request } from "./api";
import { ApiError } from "./api-error";

const ME_NAME = graphql(`
  query MeName {
    me {
      name
    }
  }
`);

// request() end to end: graphql-request, fetch and the error mapping, with
// only the API's answer mocked.
describe("request", () => {
  it("returns the typed data", async () => {
    server.use(
      api.query(ME_NAME, () =>
        HttpResponse.json({ data: { me: { name: "Lena" } } }),
      ),
    );

    await expect(request(ME_NAME)).resolves.toEqual({ me: { name: "Lena" } });
  });

  it("throws an ApiError with the API's code", async () => {
    server.use(api.query(ME_NAME, () => apiErrorResponse("UNAUTHENTICATED")));

    const error = await request(ME_NAME).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("throws UNKNOWN when the network fails", async () => {
    server.use(api.query(ME_NAME, () => HttpResponse.error()));

    await expect(request(ME_NAME)).rejects.toMatchObject({ code: "UNKNOWN" });
  });
});
