import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { api, apiErrorResponse, server } from "@/test/msw";
import { renderApp } from "@/test/render-app";
import { loggedInAs } from "@/test/session";
import { ORDER_ROWS, VESSEL_OPTIONS } from "./orders-query";

const NORDLICHT = { id: "vessel-1", name: "Nordlicht" };
const SEA_BREEZE = { id: "vessel-2", name: "Sea Breeze" };

function order(
  id: string,
  overrides: Partial<{
    title: string;
    vessel: { id: string; name: string };
    serviceType: "CLEANING" | "PROTECTION";
    status: "PLANNED" | "IN_PROGRESS" | "DONE";
    dueDate: string;
    overdue: boolean;
  }> = {},
) {
  return {
    id,
    title: `Order ${id}`,
    vessel: NORDLICHT,
    serviceType: "CLEANING" as const,
    status: "IN_PROGRESS" as const,
    dueDate: "2026-12-20T12:00:00.000Z",
    overdue: false,
    ...overrides,
  };
}

const vesselOptions = () =>
  api.query(VESSEL_OPTIONS, () =>
    HttpResponse.json({ data: { vessels: [NORDLICHT, SEA_BREEZE] } }),
  );

/** Answers every OrderRows request and records its variables. */
function orderRows(
  answer: (variables: Record<string, unknown>) => {
    orders: ReturnType<typeof order>[];
    ordersCount: number;
  },
) {
  const requests: Record<string, unknown>[] = [];
  const handler = api.query(ORDER_ROWS, ({ variables }) => {
    requests.push(variables);
    return HttpResponse.json({ data: answer(variables) });
  });
  return { handler, requests };
}

describe("OrdersPage", () => {
  it("shows the orders with translated labels and an overdue mark", async () => {
    const rows = orderRows(() => ({
      orders: [
        order("1", { title: "Clean the hull", overdue: true }),
        order("2", {
          title: "Box the engine",
          vessel: SEA_BREEZE,
          serviceType: "PROTECTION",
          status: "PLANNED",
        }),
      ],
      ordersCount: 2,
    }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);

    renderApp("/orders");

    const hull = (await screen.findByText("Clean the hull")).closest("tr")!;
    expect(within(hull).getByText("Nordlicht")).toBeInTheDocument();
    expect(within(hull).getByText("Cleaning")).toBeInTheDocument();
    expect(within(hull).getByText("In progress")).toBeInTheDocument();
    expect(within(hull).getByText("Overdue")).toBeInTheDocument();
    const engine = screen.getByText("Box the engine").closest("tr")!;
    expect(within(engine).queryByText("Overdue")).not.toBeInTheDocument();
    expect(screen.getByText("2 orders")).toBeInTheDocument();
    // First page, default order, no filters.
    expect(rows.requests[0]).toMatchObject({ skip: 0, take: 25 });
  });

  it("goes from / to the order table", async () => {
    server.use(
      loggedInAs(),
      vesselOptions(),
      orderRows(() => ({ orders: [], ordersCount: 0 })).handler,
    );
    const { router } = renderApp("/");
    await screen.findByRole("heading", { name: "Orders" });
    expect(router.state.location.pathname).toBe("/orders");
  });

  it("filters through the URL and asks the API for it", async () => {
    const rows = orderRows(() => ({ orders: [order("1")], ordersCount: 1 }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);
    const user = userEvent.setup();
    const { router } = renderApp("/orders?page=1");
    await screen.findByText("Order 1");

    await user.selectOptions(screen.getByLabelText("Status"), "Done");
    await user.selectOptions(screen.getByLabelText("Vessel"), "Sea Breeze");

    // The old rows stay visible while the new ones load (keepPreviousData),
    // so wait for the request itself, and for the table to settle.
    await waitFor(() =>
      expect(rows.requests.at(-1)).toMatchObject({
        vesselId: "vessel-2",
        status: "DONE",
        skip: 0,
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole("table").closest("[aria-busy]")).toHaveAttribute(
        "aria-busy",
        "false",
      ),
    );
    expect(router.state.location.search).toBe("?vessel=vessel-2&status=DONE");
  });

  it("starts from the filters in the URL", async () => {
    const rows = orderRows(() => ({ orders: [order("1")], ordersCount: 1 }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);

    renderApp("/orders?status=DONE&overdue=true&service=PROTECTION");

    await screen.findByText("Order 1");
    expect(rows.requests[0]).toMatchObject({
      status: "DONE",
      overdue: true,
      serviceType: "PROTECTION",
    });
    expect(screen.getByLabelText("Status")).toHaveValue("DONE");
    expect(screen.getByLabelText("Due date")).toHaveValue("true");
  });

  it("dims the old rows while a new filter loads", async () => {
    // The reload for "Done" is held back until the test lets it go, so the
    // busy state can't be missed on a fast machine.
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const handler = api.query(ORDER_ROWS, async ({ variables }) => {
      if (variables.status === "DONE") await held;
      return HttpResponse.json({
        data: { orders: [order("1")], ordersCount: 1 },
      });
    });
    server.use(loggedInAs(), vesselOptions(), handler);
    const user = userEvent.setup();
    renderApp("/orders");
    await screen.findByText("Order 1");
    expect(screen.getByRole("table").closest("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "false",
    );

    await user.selectOptions(screen.getByLabelText("Status"), "Done");

    expect(screen.getByRole("table").closest("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    release();
    await waitFor(() =>
      expect(screen.getByRole("table").closest("[aria-busy]")).toHaveAttribute(
        "aria-busy",
        "false",
      ),
    );
  });

  it("shows a skeleton with a status message on the first load", async () => {
    const rows = orderRows(() => ({ orders: [order("1")], ordersCount: 1 }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);
    renderApp("/orders");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Loading orders…",
    );
    await screen.findByText("Order 1");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("sorts by a column: ascending, descending, then the default", async () => {
    const rows = orderRows(() => ({ orders: [order("1")], ordersCount: 1 }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);
    const user = userEvent.setup();
    renderApp("/orders");
    await screen.findByText("Order 1");
    const header = screen.getByRole("columnheader", { name: /Due/ });

    // The URL changes first (the header follows it), the request after that.
    await user.click(within(header).getByRole("button"));
    await waitFor(() =>
      expect(header).toHaveAttribute("aria-sort", "ascending"),
    );
    await waitFor(() =>
      expect(rows.requests.at(-1)).toMatchObject({
        sort: { field: "DUE_DATE", direction: "ASC" },
      }),
    );

    await user.click(within(header).getByRole("button"));
    await waitFor(() =>
      expect(header).toHaveAttribute("aria-sort", "descending"),
    );
    await waitFor(() =>
      expect(rows.requests.at(-1)).toMatchObject({
        sort: { field: "DUE_DATE", direction: "DESC" },
      }),
    );

    await user.click(within(header).getByRole("button"));
    await waitFor(() => expect(header).not.toHaveAttribute("aria-sort"));
    await waitFor(() => expect(rows.requests.at(-1)?.sort).toBeUndefined());
  });

  it("pages through the list using the total count", async () => {
    const rows = orderRows(({ skip }) => ({
      orders: [order(skip === 0 ? "first" : "second")],
      ordersCount: 30,
    }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);
    const user = userEvent.setup();
    const { router } = renderApp("/orders");

    await screen.findByText("Order first");
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next" }));

    await screen.findByText("Order second");
    expect(router.state.location.search).toBe("?page=2");
    expect(rows.requests.at(-1)).toMatchObject({ skip: 25, take: 25 });
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("goes back to page 1 when a filter changes", async () => {
    const rows = orderRows(() => ({ orders: [order("1")], ordersCount: 60 }));
    server.use(loggedInAs(), vesselOptions(), rows.handler);
    const user = userEvent.setup();
    const { router } = renderApp("/orders?page=3");
    await screen.findByText("Order 1");

    await user.selectOptions(screen.getByLabelText("Service"), "Protection");

    await screen.findByText("Page 1 of 3");
    expect(router.state.location.search).toBe("?service=PROTECTION");
  });

  it("says so when no order matches", async () => {
    server.use(
      loggedInAs(),
      vesselOptions(),
      orderRows(() => ({ orders: [], ordersCount: 0 })).handler,
    );

    renderApp("/orders?status=DONE");

    expect(
      await screen.findByText("No orders match these filters."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Pages" })).toBeNull();
  });

  it("shows an error with a retry when the orders can't be loaded", async () => {
    let fail = true;
    server.use(
      loggedInAs(),
      vesselOptions(),
      api.query(ORDER_ROWS, () =>
        fail
          ? apiErrorResponse("FORBIDDEN", "Not allowed")
          : HttpResponse.json({
              data: { orders: [order("1")], ordersCount: 1 },
            }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/orders");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The orders couldn't be loaded.",
    );
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Order 1")).toBeInTheDocument();
  });

  it("still filters when the vessel list fails to load", async () => {
    server.use(
      loggedInAs(),
      api.query(VESSEL_OPTIONS, () => apiErrorResponse("FORBIDDEN")),
      orderRows(() => ({ orders: [order("1")], ordersCount: 1 })).handler,
    );

    renderApp("/orders");

    expect(await screen.findByText("Order 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Status")).toBeEnabled();
  });
});
