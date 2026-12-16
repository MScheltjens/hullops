import { weekStartOf } from "./week";

/**
 * The time zone of the yards, which decides what "today" and "this week" are.
 * The web app has the same constant (`APP_TIME_ZONE` in apps/web/src/lib/
 * dates.ts). One fixed zone, not a setting: all the yards are in Germany.
 * Decision and what it means: docs/adr/0008-yard-time-zone.md.
 */
export const YARD_TIME_ZONE = "Europe/Berlin";

/** Formats an instant as the calendar fields of the yard's clock. */
const yardClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: YARD_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  // h23: midnight is 00, not 24 (some engines write "24" with the default).
  hourCycle: "h23",
});

function yardFields(instant: Date) {
  const fields: Record<string, number> = {};
  for (const part of yardClock.formatToParts(instant)) {
    if (part.type !== "literal") fields[part.type] = Number(part.value);
  }
  return fields;
}

/**
 * Berlin's offset from UTC at an instant, in milliseconds (+1 hour in
 * winter, +2 in summer). Read from the clock itself, so the daylight saving
 * rules are the platform's, not a copy of ours.
 */
function yardOffsetMs(instant: Date): number {
  const f = yardFields(instant);
  const asIfUtc = Date.UTC(
    f.year,
    f.month - 1,
    f.day,
    f.hour,
    f.minute,
    f.second,
  );
  // The clock has no milliseconds; compare with the instant cut to seconds.
  return asIfUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The calendar day it is in Berlin at this instant, as midnight UTC of that
 * date: the form dates without a time take everywhere in the API (`@db.Date`
 * columns, `parseDateOnly`). 22:30 UTC on a summer Sunday is already Monday
 * in Berlin.
 */
export function yardDateOf(instant: Date): Date {
  const { year, month, day } = yardFields(instant);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * The instant Berlin's day begins, for the day `instant` falls in. An order
 * is overdue when its due date is before this: due "today" stays on time
 * until the day has ended in Berlin, whatever time of day the due date is
 * stored with.
 *
 * Not "midnight UTC plus an hour": that differs by a hour in summer, and
 * the days the clocks change are 23 or 25 hours long.
 */
export function startOfYardDay(instant: Date): Date {
  const midnightUtc = yardDateOf(instant).getTime();
  // The offset at midnight is what we want to subtract, but it has to be
  // looked up at the answer, which is up to two hours away from the guess.
  // The clocks change at 01:00 UTC, never between Berlin midnight and the
  // guess, so one correction is enough.
  const guess = midnightUtc - yardOffsetMs(new Date(midnightUtc));
  const offset = yardOffsetMs(new Date(guess));
  return new Date(midnightUtc - offset);
}

/**
 * The Monday of the week it is in Berlin at this instant, as midnight UTC
 * (the form of `CrewAssignment.weekStart`). For "this week" of a user, who
 * reads the clock on the yard: on Monday at 00:30 in Berlin it is the new
 * week, though UTC still says Sunday.
 *
 * For a date that is already a date, use `weekStartOf` in week.ts.
 */
export function yardWeekStart(instant: Date): Date {
  return weekStartOf(yardDateOf(instant));
}
