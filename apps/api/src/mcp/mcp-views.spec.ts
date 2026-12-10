import {
  orderDetailSchema,
  toOrderDetail,
  toOrderSummary,
  toVesselWeeks,
  type OrderForList,
} from "./mcp-views";
import type { OrderWithRelations } from "../orders/orders.service";

const now = new Date("2026-12-10T12:00:00Z");
// Users as PrismaService loads them: with an email, which must not get out.
const lena = { id: "u-lena", name: "Lena", email: "lena@example.com" };
const mehmet = { id: "u-mehmet", name: "Mehmet", email: "m@example.com" };
const alpha = { id: "v-alpha", name: "Alpha" };
const bravo = { id: "v-bravo", name: "Bravo" };

const listed = {
  id: "o-1",
  title: "Hull cleaning",
  status: "IN_PROGRESS",
  serviceType: "CLEANING",
  startDate: new Date("2026-12-01T07:00:00Z"),
  dueDate: new Date("2026-12-09T16:00:00Z"),
  shipyard: "Elbe yard",
  berth: null,
  vessel: alpha,
  assignments: [{ user: mehmet }],
} as unknown as OrderForList;

describe("toOrderSummary", () => {
  it("gives codes, ISO dates, and the computed overdue flag", () => {
    expect(toOrderSummary(listed, now)).toEqual({
      id: "o-1",
      title: "Hull cleaning",
      status: "IN_PROGRESS",
      serviceType: "CLEANING",
      overdue: true,
      startDate: "2026-12-01T07:00:00.000Z",
      dueDate: "2026-12-09T16:00:00.000Z",
      shipyard: "Elbe yard",
      berth: null,
      vessel: { id: "v-alpha", name: "Alpha" },
      team: [{ id: "u-mehmet", name: "Mehmet" }],
    });
  });
});

describe("toOrderDetail", () => {
  const detailed = {
    ...listed,
    description: null,
    areaSqm: 120,
    createdBy: lena,
    cleaningDetails: { method: "High-pressure water", surface: "Hull" },
    protectionDetails: null,
    statusUpdates: [
      {
        status: "PLANNED",
        note: null,
        author: lena,
        createdAt: new Date("2026-12-01T06:00:00Z"),
        photos: [],
      },
      {
        status: "IN_PROGRESS",
        note: "Started",
        author: mehmet,
        createdAt: new Date("2026-12-02T08:00:00Z"),
        photos: [{ id: "p-1" }, { id: "p-2" }],
      },
    ],
    comments: [
      {
        text: "Leave the bow for tomorrow",
        source: "Yard engineer",
        author: lena,
        createdAt: new Date("2026-12-02T09:00:00Z"),
      },
    ],
  } as unknown as OrderWithRelations;

  it("matches the tool's output schema", () => {
    expect(() =>
      orderDetailSchema.parse(toOrderDetail(detailed, now)),
    ).not.toThrow();
  });

  it("counts photos instead of linking them, and leaves emails out", () => {
    const detail = toOrderDetail(detailed, now);
    expect(detail.history.map((update) => update.photoCount)).toEqual([0, 2]);
    expect(JSON.stringify(detail)).not.toContain("@example.com");
  });
});

describe("toVesselWeeks", () => {
  it("puts the request and the crew of each vessel together, by name", () => {
    const weeks = toVesselWeeks(
      [
        {
          vessel: bravo,
          workersNeeded: 3,
          workersActual: null,
          note: null,
          enteredBy: lena,
          requestedWorkers: [{ user: mehmet }],
        },
      ],
      [
        { vessel: bravo, user: mehmet },
        { vessel: alpha, user: lena },
      ],
    );

    expect(weeks).toEqual([
      {
        vessel: { id: "v-alpha", name: "Alpha" },
        request: null,
        crew: [{ id: "u-lena", name: "Lena" }],
      },
      {
        vessel: { id: "v-bravo", name: "Bravo" },
        request: {
          workersNeeded: 3,
          workersActual: null,
          requestedByName: [{ id: "u-mehmet", name: "Mehmet" }],
          note: null,
          enteredBy: { id: "u-lena", name: "Lena" },
        },
        crew: [{ id: "u-mehmet", name: "Mehmet" }],
      },
    ]);
  });
});
