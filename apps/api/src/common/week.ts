/**
 * Weeks, as plain functions. A week is identified by its Monday, written
 * "2026-10-26". Dates are handled in UTC so the answer never depends on the
 * server's timezone.
 */

import { BadRequestException } from "@nestjs/common";

/** Parses "YYYY-MM-DD" into midnight UTC, or null if it isn't a real date. */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [match[1], match[2], match[3]].map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // "2026-02-31" would roll over to March; reject it instead.
  const roundTrips =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return roundTrips ? date : null;
}

/**
 * Parses a week given as its Monday, or refuses it with one message, so every
 * query that takes a `weekStart` answers the same for the same bad input.
 */
export function parseWeekStart(value: string): Date {
  const week = parseDateOnly(value);
  if (!week || !isMonday(week)) {
    throw new BadRequestException(
      "weekStart must be a Monday, written like 2026-10-26",
    );
  }
  return week;
}

/** The date as "YYYY-MM-DD". */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whether the date (in UTC) is a Monday. */
export function isMonday(date: Date): boolean {
  return date.getUTCDay() === 1;
}

const DAY_MS = 86_400_000;

/**
 * Midnight UTC on the Monday of the week that `date` falls in (by its UTC
 * calendar date). For a value that already is a date (`@db.Date`, a parsed
 * `YYYY-MM-DD`). For "this week" at an instant, use `yardWeekStart` in
 * yard-time.ts: the clock on the yard is Berlin's, not UTC's.
 */
export function weekStartOf(date: Date): Date {
  const midnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  const daysSinceMonday = (new Date(midnight).getUTCDay() + 6) % 7;
  return new Date(midnight - daysSinceMonday * DAY_MS);
}

/** The same weekday, `weeks` weeks later (or earlier, when negative). */
export function addWeeks(date: Date, weeks: number): Date {
  return new Date(date.getTime() + weeks * 7 * DAY_MS);
}
