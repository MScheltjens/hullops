import { describe, expect, it } from "vitest";
import { buildBoard, moveWorker, type PlanRow } from "./crew-board";

const anna = { id: "w1", name: "Anna" };
const ben = { id: "w2", name: "Ben" };
const cem = { id: "w3", name: "Cem" };
const nordlicht = { id: "v1", name: "Nordlicht" };
const seaBreeze = { id: "v2", name: "Sea Breeze" };

describe("buildBoard", () => {
  it("puts workers on their vessel and the rest in 'unplanned', by name", () => {
    const plan: PlanRow[] = [
      { user: ben, vessel: nordlicht },
      { user: anna, vessel: nordlicht },
    ];

    const board = buildBoard([cem, ben, anna], [nordlicht, seaBreeze], plan);

    expect(board.unplanned).toEqual([cem]);
    expect(board.columns).toEqual([
      { vessel: nordlicht, crew: [anna, ben] },
      { vessel: seaBreeze, crew: [] },
    ]);
  });

  it("shows a planned worker missing from the worker list on their vessel", () => {
    // E.g. deactivated since: the plan still has him, so he must stay visible.
    const board = buildBoard(
      [],
      [nordlicht],
      [{ user: anna, vessel: nordlicht }],
    );
    expect(board.columns[0]?.crew).toEqual([anna]);
  });
});

describe("moveWorker", () => {
  const plan: PlanRow[] = [{ user: anna, vessel: nordlicht }];

  it("plans an unplanned worker", () => {
    expect(moveWorker(plan, ben, seaBreeze)).toEqual([
      ...plan,
      { user: ben, vessel: seaBreeze },
    ]);
  });

  it("moves a planned worker: still one vessel per week", () => {
    expect(moveWorker(plan, anna, seaBreeze)).toEqual([
      { user: anna, vessel: seaBreeze },
    ]);
  });

  it("unplans with null", () => {
    expect(moveWorker(plan, anna, null)).toEqual([]);
  });

  it("does not change the plan it was given", () => {
    moveWorker(plan, anna, null);
    expect(plan).toHaveLength(1);
  });
});
