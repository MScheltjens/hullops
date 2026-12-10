import { buildOrderBy } from "./order-sorting";

describe("buildOrderBy", () => {
  it("sorts on the chosen column, then the due date, then the id", () => {
    expect(buildOrderBy({ field: "VESSEL", direction: "ASC" })).toEqual([
      { vessel: { name: "asc" } },
      { dueDate: "asc" },
      { id: "asc" },
    ]);
  });

  it("applies the direction to the chosen column only", () => {
    expect(buildOrderBy({ field: "STATUS", direction: "DESC" })).toEqual([
      { status: "desc" },
      { dueDate: "asc" },
      { id: "asc" },
    ]);
  });

  it("doesn't repeat the due date when sorting on it", () => {
    expect(buildOrderBy({ field: "DUE_DATE", direction: "DESC" })).toEqual([
      { dueDate: "desc" },
      { id: "asc" },
    ]);
  });

  it("sorts on when the order was created", () => {
    expect(buildOrderBy({ field: "CREATED_AT", direction: "ASC" })[0]).toEqual({
      createdAt: "asc",
    });
  });
});
