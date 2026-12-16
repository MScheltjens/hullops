import {
  YARD_TIME_ZONE,
  startOfYardDay,
  yardDateOf,
  yardWeekStart,
} from "./yard-time";

const iso = (date: Date) => date.toISOString();

describe("YARD_TIME_ZONE", () => {
  it("is Berlin, where the yards are", () => {
    expect(YARD_TIME_ZONE).toBe("Europe/Berlin");
  });
});

describe("yardDateOf", () => {
  it("is the calendar day in Berlin, as midnight UTC", () => {
    // 22:30 UTC in summer is already 00:30 the next day in Berlin.
    expect(iso(yardDateOf(new Date("2026-07-05T22:30:00Z")))).toBe(
      "2026-07-06T00:00:00.000Z",
    );
    // In winter the same hour is still 23:30 the same day.
    expect(iso(yardDateOf(new Date("2026-12-05T22:30:00Z")))).toBe(
      "2026-12-05T00:00:00.000Z",
    );
  });

  it("is the same day for noon UTC, how the web form stores a date", () => {
    expect(iso(yardDateOf(new Date("2026-07-06T12:00:00Z")))).toBe(
      "2026-07-06T00:00:00.000Z",
    );
    expect(iso(yardDateOf(new Date("2026-12-07T12:00:00Z")))).toBe(
      "2026-12-07T00:00:00.000Z",
    );
  });
});

describe("startOfYardDay", () => {
  it.each([
    ["summer time (UTC+2)", "2026-07-01T10:00:00Z", "2026-06-30T22:00:00.000Z"],
    ["winter time (UTC+1)", "2026-12-16T10:00:00Z", "2026-12-15T23:00:00.000Z"],
    [
      "the day summer time starts (29 March 2026, 23 hours long)",
      "2026-03-29T12:00:00Z",
      "2026-03-28T23:00:00.000Z",
    ],
    [
      "the day after summer time started",
      "2026-03-30T12:00:00Z",
      "2026-03-29T22:00:00.000Z",
    ],
    [
      "the day summer time ends (25 October 2026, 25 hours long)",
      "2026-10-25T12:00:00Z",
      "2026-10-24T22:00:00.000Z",
    ],
    [
      "the day after summer time ended",
      "2026-10-26T12:00:00Z",
      "2026-10-25T23:00:00.000Z",
    ],
  ])("is midnight in Berlin on %s", (_label, now, expected) => {
    expect(iso(startOfYardDay(new Date(now)))).toBe(expected);
  });

  it("is the same instant for every moment of one Berlin day", () => {
    // Berlin 00:00:00 and 23:59:59 on 2026-07-01.
    const first = startOfYardDay(new Date("2026-06-30T22:00:00Z"));
    const last = startOfYardDay(new Date("2026-07-01T21:59:59Z"));
    expect(iso(first)).toBe(iso(last));
    // One second later is the next day.
    expect(iso(startOfYardDay(new Date("2026-07-01T22:00:00Z")))).toBe(
      "2026-07-01T22:00:00.000Z",
    );
  });
});

describe("yardWeekStart", () => {
  it.each([
    // Summer time: Berlin is two hours ahead of UTC.
    ["Sunday 23:59:59 in summer", "2026-07-05T21:59:59Z", "2026-06-29"],
    ["Monday 00:00 in summer", "2026-07-05T22:00:00Z", "2026-07-06"],
    ["Monday 00:30 in summer", "2026-07-05T22:30:00Z", "2026-07-06"],
    // Winter time: one hour ahead.
    ["Sunday 23:59:59 in winter", "2026-12-06T22:59:59Z", "2026-11-30"],
    ["Monday 00:00 in winter", "2026-12-06T23:00:00Z", "2026-12-07"],
    ["Monday 00:30 in winter", "2026-12-06T23:30:00Z", "2026-12-07"],
    // The nights the clocks change.
    [
      "Sunday 23:59:59, the day summer time starts",
      "2026-03-29T21:59:59Z",
      "2026-03-23",
    ],
    [
      "Monday 00:30 after summer time started",
      "2026-03-29T22:30:00Z",
      "2026-03-30",
    ],
    [
      "Sunday 23:59:59, the day summer time ends",
      "2026-10-25T22:59:59Z",
      "2026-10-19",
    ],
    [
      "Monday 00:30 after summer time ended",
      "2026-10-25T23:30:00Z",
      "2026-10-26",
    ],
    ["the middle of a week", "2026-12-16T10:00:00Z", "2026-12-14"],
  ])("%s", (_label, now, monday) => {
    expect(iso(yardWeekStart(new Date(now)))).toBe(`${monday}T00:00:00.000Z`);
  });
});
