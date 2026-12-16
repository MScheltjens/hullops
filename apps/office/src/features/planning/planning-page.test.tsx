import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { api, apiErrorResponse, server } from "@/test/msw";
import { renderApp } from "@/test/render-app";
import { loggedInAs } from "@/test/session";
import type { PlanRow } from "./crew-board";
import {
  PLAN_CREW_MEMBERS,
  PLANNING_BOARD,
  UNPLAN_CREW_MEMBER,
} from "./planning-query";

const anna = { id: "w1", name: "Anna Keller" };
const ben = { id: "w2", name: "Ben Maier" };
const nordlicht = { id: "v1", name: "Nordlicht" };
const seaBreeze = { id: "v2", name: "Sea Breeze" };

const WEEK = "2026-12-21";

/**
 * A board whose plan the test can change, like the API's database: every
 * request for the week gets the current plan, and records its variables.
 */
function board(initialPlan: PlanRow[]) {
  const state = { plan: initialPlan, requests: [] as string[] };
  const handler = api.query(PLANNING_BOARD, ({ variables }) => {
    state.requests.push(variables.weekStart);
    return HttpResponse.json({
      data: {
        crewPlan: state.plan,
        vessels: [nordlicht, seaBreeze],
        users: [anna, ben],
      },
    });
  });
  return { state, handler };
}

const column = (name: string) => screen.getByRole("region", { name });

describe("PlanningPage", () => {
  it("shows a column per vessel and the workers on none as unplanned", async () => {
    const { handler } = board([{ user: anna, vessel: nordlicht }]);
    server.use(loggedInAs(), handler);

    renderApp(`/planning?week=${WEEK}`);

    expect(await screen.findByText("Week 52, from Dec 21, 2026")).toBeVisible();
    expect(within(column("Nordlicht")).getByText("Anna Keller")).toBeVisible();
    expect(within(column("Sea Breeze")).queryByRole("listitem")).toBeNull();
    expect(within(column("Unplanned")).getByText("Ben Maier")).toBeVisible();
  });

  it("moves a worker at once, then sends it to the API", async () => {
    const { state, handler } = board([]);
    const sent: unknown[] = [];
    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      loggedInAs(),
      handler,
      api.mutation(PLAN_CREW_MEMBERS, async ({ variables }) => {
        sent.push(variables.input);
        await answered;
        state.plan = [{ user: anna, vessel: seaBreeze }];
        return HttpResponse.json({
          data: { planCrewMembers: [{ user: { id: anna.id } }] },
        });
      }),
    );
    const user = userEvent.setup();

    renderApp(`/planning?week=${WEEK}`);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Move Anna Keller to" }),
      "Sea Breeze",
    );

    // Optimistic: the card is already in its new column, the API hasn't
    // answered yet.
    expect(
      await within(column("Sea Breeze")).findByText("Anna Keller"),
    ).toBeVisible();
    expect(sent).toEqual([
      { userIds: [anna.id], vesselId: seaBreeze.id, weekStart: WEEK },
    ]);

    answer();
    await waitFor(() =>
      expect(
        within(column("Sea Breeze")).getByText("Anna Keller"),
      ).toBeVisible(),
    );
    // And the board was fetched again afterwards.
    await waitFor(() => expect(state.requests.length).toBeGreaterThan(1));
  });

  it("takes a worker off the plan", async () => {
    const { state, handler } = board([{ user: anna, vessel: nordlicht }]);
    const sent: unknown[] = [];
    server.use(
      loggedInAs(),
      handler,
      api.mutation(UNPLAN_CREW_MEMBER, ({ variables }) => {
        sent.push(variables);
        state.plan = [];
        return HttpResponse.json({ data: { unplanCrewMember: true } });
      }),
    );
    const user = userEvent.setup();

    renderApp(`/planning?week=${WEEK}`);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Move Anna Keller to" }),
      "Unplanned",
    );

    expect(
      await within(column("Unplanned")).findByText("Anna Keller"),
    ).toBeVisible();
    expect(sent).toEqual([{ userId: anna.id, weekStart: WEEK }]);
  });

  it("puts the card back and says so when the API refuses", async () => {
    const { handler } = board([{ user: anna, vessel: nordlicht }]);
    server.use(
      loggedInAs(),
      handler,
      api.mutation(PLAN_CREW_MEMBERS, () =>
        apiErrorResponse("INTERNAL_SERVER_ERROR"),
      ),
    );
    const user = userEvent.setup();

    renderApp(`/planning?week=${WEEK}`);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Move Anna Keller to" }),
      "Sea Breeze",
    );

    expect(
      await screen.findByText(
        "The move didn't work and was undone. Please try again.",
      ),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        within(column("Nordlicht")).getByText("Anna Keller"),
      ).toBeVisible(),
    );
    expect(within(column("Sea Breeze")).queryByText("Anna Keller")).toBeNull();
  });

  it("says the plan was not changed when the API rejects the move", async () => {
    const { handler } = board([]);
    server.use(
      loggedInAs(),
      handler,
      api.mutation(PLAN_CREW_MEMBERS, () => apiErrorResponse("BAD_REQUEST")),
    );
    const user = userEvent.setup();

    renderApp(`/planning?week=${WEEK}`);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Move Anna Keller to" }),
      "Nordlicht",
    );

    expect(await screen.findByText(/The plan was not changed/)).toBeVisible();
    await waitFor(() =>
      expect(
        within(column("Unplanned")).getByText("Anna Keller"),
      ).toBeVisible(),
    );
  });

  it("switches to the next and the previous week through the URL", async () => {
    const { state, handler } = board([]);
    server.use(loggedInAs(), handler);
    const user = userEvent.setup();

    const { router } = renderApp(`/planning?week=${WEEK}`);
    await user.click(await screen.findByRole("button", { name: "Next week" }));

    expect(await screen.findByText("Week 53, from Dec 28, 2026")).toBeVisible();
    expect(router.state.location.search).toBe("?week=2026-12-28");
    expect(state.requests).toContain("2026-12-28");

    await user.click(screen.getByRole("button", { name: "Previous week" }));
    await user.click(screen.getByRole("button", { name: "Previous week" }));
    expect(await screen.findByText("Week 51, from Dec 14, 2026")).toBeVisible();
    expect(router.state.location.search).toBe("?week=2026-12-14");
  });

  it("treats any date in the week as that week", async () => {
    const { handler } = board([]);
    server.use(loggedInAs(), handler);

    renderApp("/planning?week=2026-12-27");

    expect(await screen.findByText("Week 52, from Dec 21, 2026")).toBeVisible();
  });

  it("fetches the board again when the window gets focus", async () => {
    const { state, handler } = board([]);
    server.use(loggedInAs(), handler);

    renderApp(`/planning?week=${WEEK}`);
    await screen.findByText("Week 52, from Dec 21, 2026");
    const before = state.requests.length;

    // Another project lead planned meanwhile; coming back to the tab shows it.
    state.plan = [{ user: ben, vessel: seaBreeze }];
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));

    expect(
      await within(column("Sea Breeze")).findByText("Ben Maier"),
    ).toBeVisible();
    expect(state.requests.length).toBeGreaterThan(before);
  });

  it("offers a retry when the board can't be loaded", async () => {
    server.use(
      loggedInAs(),
      api.query(PLANNING_BOARD, () => apiErrorResponse("FORBIDDEN")),
    );

    renderApp(`/planning?week=${WEEK}`);

    expect(
      await screen.findByText(/The plan couldn't be loaded/),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
