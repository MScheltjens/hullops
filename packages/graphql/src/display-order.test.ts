import { describe, expect, it } from "vitest";
import { inDisplayOrder } from "./display-order.ts";

type Status = "DONE" | "IN_PROGRESS" | "PLANNED";

describe("inDisplayOrder", () => {
  it("returns the list as it is, in its own order", () => {
    const flow = inDisplayOrder<Status>()(["PLANNED", "IN_PROGRESS", "DONE"]);
    expect(flow).toEqual(["PLANNED", "IN_PROGRESS", "DONE"]);
  });

  it("refuses a list that misses a value (checked by tsc)", () => {
    // @ts-expect-error: "DONE" is missing
    const partial = inDisplayOrder<Status>()(["PLANNED", "IN_PROGRESS"]);
    expect(partial).toHaveLength(2);
  });

  it("refuses a value that isn't in the enum (checked by tsc)", () => {
    const list = inDisplayOrder<Status>()([
      "PLANNED",
      "IN_PROGRESS",
      "DONE",
      // @ts-expect-error: not a status
      "CANCELLED",
    ]);
    expect(list).toHaveLength(4);
  });
});
