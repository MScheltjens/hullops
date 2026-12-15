import { describe, expect, it } from "vitest";
import {
  nextSort,
  parseOrderListParams,
  toSearchParams,
  withChange,
  type OrderListParams,
} from "./order-list-params";

const parse = (query: string) =>
  parseOrderListParams(new URLSearchParams(query));

describe("parseOrderListParams", () => {
  it("is the plain table without a query", () => {
    expect(parse("")).toEqual({
      vesselId: undefined,
      status: undefined,
      serviceType: undefined,
      overdue: undefined,
      sort: undefined,
      page: 1,
    });
  });

  it("reads filters, sorting and page", () => {
    expect(
      parse(
        "vessel=v1&status=IN_PROGRESS&service=CLEANING&overdue=false&sort=DUE_DATE&dir=DESC&page=3",
      ),
    ).toEqual({
      vesselId: "v1",
      status: "IN_PROGRESS",
      serviceType: "CLEANING",
      overdue: false,
      sort: { field: "DUE_DATE", direction: "DESC" },
      page: 3,
    });
  });

  it("sorts ascending when the direction is missing", () => {
    expect(parse("sort=VESSEL").sort).toEqual({
      field: "VESSEL",
      direction: "ASC",
    });
  });

  it("ignores what isn't valid instead of passing it on to the API", () => {
    const params = parse(
      "status=ARCHIVED&service=x&overdue=maybe&sort=TITLE&dir=UP&page=-3",
    );
    expect(params).toMatchObject({
      status: undefined,
      serviceType: undefined,
      overdue: undefined,
      sort: undefined,
      page: 1,
    });
  });

  it.each(["abc", "0", "1.5", ""])("reads page=%s as page 1", (page) => {
    expect(parse(`page=${page}`).page).toBe(1);
  });
});

describe("toSearchParams", () => {
  it("writes nothing for the default", () => {
    expect(toSearchParams({ page: 1 }).toString()).toBe("");
  });

  it("round-trips through parseOrderListParams", () => {
    const params: OrderListParams = {
      vesselId: "v1",
      status: "DONE",
      serviceType: "PROTECTION",
      overdue: true,
      sort: { field: "STATUS", direction: "DESC" },
      page: 2,
    };
    expect(parseOrderListParams(toSearchParams(params))).toEqual(params);
  });

  it("keeps `overdue=false`, which is a filter too", () => {
    expect(toSearchParams({ overdue: false, page: 1 }).get("overdue")).toBe(
      "false",
    );
  });
});

describe("withChange", () => {
  it("goes back to page 1", () => {
    expect(withChange({ page: 4 }, { status: "DONE" })).toEqual({
      status: "DONE",
      page: 1,
    });
  });
});

describe("nextSort", () => {
  it("goes ascending, descending, then back to the default", () => {
    const asc = nextSort(undefined, "DUE_DATE");
    expect(asc).toEqual({ field: "DUE_DATE", direction: "ASC" });
    const desc = nextSort(asc, "DUE_DATE");
    expect(desc).toEqual({ field: "DUE_DATE", direction: "DESC" });
    expect(nextSort(desc, "DUE_DATE")).toBeUndefined();
  });

  it("starts another column at ascending", () => {
    expect(
      nextSort({ field: "DUE_DATE", direction: "DESC" }, "VESSEL"),
    ).toEqual({ field: "VESSEL", direction: "ASC" });
  });
});
