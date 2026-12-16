# 8. Overdue and "this week" follow the yard's clock (Europe/Berlin)

- **Status:** accepted
- **Date:** 2026-12-16
- **Issue:** #148

## Context

Two rules depend on what day it is:

- **Overdue:** an order whose due date has passed and which isn't `DONE`.
- **This week:** which vessels a worker sees (planned this week or next) and which workers a team lead may add to an order.

Both were computed in UTC, and "overdue" compared the due date with the current *moment*. Clients store a date picked in a form as 12:00 UTC of that day. So:

- An order due on Tuesday became overdue on Tuesday at 12:00 UTC, 14:00 in Berlin in summer, in the middle of the working day.
- On Monday between 00:00 and 02:00 in Berlin (summer; 01:00 in winter) UTC still said Sunday, so a worker planned from Monday didn't see the vessel yet.

People on the yard read the clock in Berlin.

## Decision

**One fixed time zone, `YARD_TIME_ZONE = "Europe/Berlin"`, in `apps/api/src/common/yard-time.ts`; dates stay as they are stored.**

- **A due date is a day, not a moment.** An order is overdue from the start of the next day in Berlin: `dueDate < startOfYardDay(now)`. The same condition is used by `isOverdue` and by the `overdue` filter (`buildOrdersWhere`), so the list and the flag agree.
- **"This week" is the Berlin calendar week:** `yardWeekStart(now)` is the Monday of the week it is in Berlin (midnight UTC, the form of `CrewAssignment.weekStart`). `visibleVesselsWhere` and `assignTeamMember` use it.
- **`weekStartOf(date)` stays** for values that already are dates (a parsed `YYYY-MM-DD`, as the MCP `get-staffing` tool gets). Converting those through Berlin would shift them.
- **The offset comes from `Intl`,** not from a hand-written daylight saving rule. Tests cover the nights the clocks change (29 March and 25 October 2026), when the day is 23 or 25 hours long.
- **The seed** stores order dates at 12:00 UTC of the Berlin day, like the clients, and plans the crew by `yardWeekStart`.
- The web app has the same constant for its own formatting (`APP_TIME_ZONE`).

## Alternatives considered

| Option | How | For | Against |
|---|---|---|---|
| **Keep timestamps, compare with the start of the Berlin day** (chosen) | As above | No migration; no change to the GraphQL type or to any client | The date column still holds a time of day that means nothing |
| `dueDate`/`startDate` as `@db.Date` | Migration; the field becomes a date | The type says what it is; no zone needed for overdue | Changes the GraphQL scalar for every client; a migration of existing rows; the "this week" rule needs the zone anyway |
| A zone per yard or per user | Setting on `Vessel` or `User` | Right for yards in other countries | Nothing needs it yet; more settings to get wrong |
| Zone from an environment variable | `YARD_TIME_ZONE` in the env | Changeable without a release | A server-side setting that must agree with the clients; the tests would depend on the environment |

## Consequences

- **A yard in another time zone** would need the zone per vessel (or yard). Every use goes through `yard-time.ts`, so that is where it changes.
- **Not part of this decision:** the clients still compute their default week from UTC (web `mondayOf(now)`, office `week.ts`). Around Sunday night/Monday morning the picker can default to the previous week. Only the default is affected, the API rules are right.
