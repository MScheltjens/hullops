import { describe, expect, it } from "vitest";
import {
  addWeeks,
  isoWeek,
  mondayOf,
  parseWeekParam,
  toDateOnly,
} from "./week";

const date = (value: string) => new Date(`${value}T00:00:00Z`);

describe("mondayOf", () => {
  it("gives the Monday of the week", () => {
    expect(toDateOnly(mondayOf(date("2026-12-16")))).toBe("2026-12-14");
    expect(toDateOnly(mondayOf(date("2026-12-14")))).toBe("2026-12-14");
  });

  it("puts a Sunday in the week that began six days earlier", () => {
    expect(toDateOnly(mondayOf(date("2026-12-20")))).toBe("2026-12-14");
  });

  it("ignores the time of day", () => {
    expect(toDateOnly(mondayOf(new Date("2026-12-16T23:59:59Z")))).toBe(
      "2026-12-14",
    );
  });
});

describe("addWeeks", () => {
  it("moves forward and back, across a year", () => {
    expect(toDateOnly(addWeeks(date("2026-12-28"), 1))).toBe("2027-01-04");
    expect(toDateOnly(addWeeks(date("2026-12-14"), -1))).toBe("2026-12-07");
  });
});

describe("isoWeek", () => {
  it("numbers weeks by the year their Thursday is in", () => {
    expect(isoWeek(date("2026-12-14"))).toBe(51);
    // 2026-12-28 has its Thursday on 2027-01-01.
    expect(isoWeek(date("2026-12-28"))).toBe(53);
    expect(isoWeek(date("2027-01-04"))).toBe(1);
  });
});

describe("parseWeekParam", () => {
  const now = new Date("2026-12-16T10:00:00Z");

  it("takes the Monday of any valid date", () => {
    expect(toDateOnly(parseWeekParam("2026-12-23", now))).toBe("2026-12-21");
  });

  it("falls back to next week when missing or invalid", () => {
    for (const value of [null, "", "abc", "2026-02-31", "2026-13-01"]) {
      expect(toDateOnly(parseWeekParam(value, now))).toBe("2026-12-21");
    }
  });
});
