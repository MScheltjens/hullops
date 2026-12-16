import type { ResultOf } from "@hullops/graphql";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { api, apiErrorResponse, server } from "@/test/msw";
import { renderApp } from "@/test/render-app";
import { loggedInAs } from "@/test/session";
import { ADD_ORDER_COMMENT, ORDER_DETAIL } from "./order-detail-query";
import { ORDER_ROWS, VESSEL_OPTIONS } from "./orders-query";

const lena = { id: "user-1", name: "Lena Hoffmann" };
const mehmet = { id: "user-2", name: "Mehmet Yilmaz" };

type Order = NonNullable<ResultOf<typeof ORDER_DETAIL>["order"]>;

const base: Order = {
  id: "order-1",
  title: "Clean the hull",
  description: "Remove fouling before the dock.",
  serviceType: "CLEANING",
  status: "IN_PROGRESS",
  overdue: true,
  shipyard: "Elbe Werft",
  berth: "Dock 2",
  areaSqm: 120,
  startDate: "2026-12-01T08:00:00.000Z",
  dueDate: "2026-12-20T12:00:00.000Z",
  vessel: { id: "vessel-1", name: "Nordlicht" },
  cleaningDetails: { method: "High-pressure water", surface: "Hull" },
  protectionDetails: null,
  team: [{ id: mehmet.id, name: mehmet.name, role: "WORKER" }],
  history: [
    {
      id: "update-1",
      status: "IN_PROGRESS",
      note: "Started on the port side.",
      createdAt: "2026-12-02T09:30:00.000Z",
      author: mehmet,
      photos: [
        {
          id: "photo-1",
          url: "https://storage.example/photo-1?sig=abc",
          mimeType: "image/jpeg",
        },
      ],
    },
  ],
  comments: [
    {
      id: "comment-1",
      text: "Gate 3 is closed on Friday.",
      source: "Hafenwerft Nord, by mail",
      createdAt: "2026-12-03T10:00:00.000Z",
      author: lena,
    },
  ],
};

const orderDetail = (order: Order | null) =>
  api.query(ORDER_DETAIL, () => HttpResponse.json({ data: { order } }));

describe("OrderDetailPage", () => {
  it("shows a cleaning order with its history, photos, comments and team", async () => {
    server.use(loggedInAs(), orderDetail(base));

    renderApp("/orders/order-1");

    expect(
      await screen.findByRole("heading", { name: "Clean the hull" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText("High-pressure water")).toBeInTheDocument();
    expect(screen.getByText("Elbe Werft")).toBeInTheDocument();

    const history = screen.getByRole("region", { name: "History" });
    expect(
      within(history).getByText("Started on the port side."),
    ).toBeVisible();
    // The signed URL is shown as it came, in a plain <img>.
    expect(within(history).getByRole("img")).toHaveAttribute(
      "src",
      "https://storage.example/photo-1?sig=abc",
    );

    const comments = screen.getByRole("region", { name: "Comments" });
    expect(
      within(comments).getByText("Gate 3 is closed on Friday."),
    ).toBeInTheDocument();
    expect(
      within(comments).getByText(/Hafenwerft Nord, by mail/),
    ).toBeInTheDocument();

    const team = screen.getByRole("region", { name: "Team" });
    expect(within(team).getByText("Mehmet Yilmaz")).toBeInTheDocument();
    expect(within(team).getByText("Worker")).toBeInTheDocument();
  });

  it("shows a skeleton with a status message until the order arrives", async () => {
    server.use(loggedInAs(), orderDetail(base));

    renderApp("/orders/order-1");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Loading order…",
    );
    await screen.findByRole("heading", { name: "Clean the hull" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the protection details with translated labels", async () => {
    server.use(
      loggedInAs(),
      orderDetail({
        ...base,
        serviceType: "PROTECTION",
        cleaningDetails: null,
        protectionDetails: {
          kind: "ENCLOSURE",
          materials: ["OSB_FIRE_RESISTANT", "GLASS_FIBER_FABRIC"],
          layers: 2,
          protectedItem: "Main engine",
          coatingProduct: null,
          targetThicknessUm: null,
        },
        team: [],
      }),
    );

    renderApp("/orders/order-1");

    const details = await screen.findByRole("region", { name: "Details" });
    expect(within(details).getByText("Main engine")).toBeInTheDocument();
    expect(within(details).getByText("Enclosure")).toBeInTheDocument();
    expect(within(details).queryByText("Cleaning method")).toBeNull();
    expect(
      screen.getByText("Nobody is on this order yet."),
    ).toBeInTheDocument();
  });

  it("shows 'not found' when the API answers null (unknown or out of sight)", async () => {
    server.use(loggedInAs(), orderDetail(null));

    renderApp("/orders/not-mine");

    expect(await screen.findByText("Page not found")).toBeInTheDocument();
  });

  it("adds a comment and shows the refreshed list", async () => {
    let comments = base.comments;
    const sent: unknown[] = [];
    server.use(
      loggedInAs(),
      api.query(ORDER_DETAIL, () =>
        HttpResponse.json({ data: { order: { ...base, comments } } }),
      ),
      api.mutation(ADD_ORDER_COMMENT, ({ variables }) => {
        sent.push(variables.input);
        comments = [
          ...comments,
          {
            id: "comment-2",
            text: variables.input.text,
            source: null,
            createdAt: "2026-12-04T08:00:00.000Z",
            author: lena,
          },
        ];
        return HttpResponse.json({
          data: { addOrderComment: { id: "order-1" } },
        });
      }),
    );
    const user = userEvent.setup();

    renderApp("/orders/order-1");
    await user.type(await screen.findByLabelText("Comment"), "Crane booked");
    await user.click(screen.getByRole("button", { name: "Add comment" }));

    expect(await screen.findByText("Crane booked")).toBeInTheDocument();
    expect(sent).toEqual([{ orderId: "order-1", text: "Crane booked" }]);
    expect(screen.getByLabelText("Comment")).toHaveValue("");
  });

  it("says so when the comment can't be saved", async () => {
    server.use(
      loggedInAs(),
      orderDetail(base),
      api.mutation(ADD_ORDER_COMMENT, () => apiErrorResponse("FORBIDDEN")),
    );
    const user = userEvent.setup();

    renderApp("/orders/order-1");
    await user.type(await screen.findByLabelText("Comment"), "Hello");
    await user.click(screen.getByRole("button", { name: "Add comment" }));

    expect(
      await screen.findByText(
        "The comment couldn't be saved. Please try again.",
      ),
    ).toBeInTheDocument();
    // The text stays, so nothing typed is lost.
    expect(screen.getByLabelText("Comment")).toHaveValue("Hello");
  });

  it("opens from the order table", async () => {
    server.use(
      loggedInAs(),
      api.query(ORDER_ROWS, () =>
        HttpResponse.json({
          data: {
            orders: [
              {
                id: "order-1",
                title: "Clean the hull",
                serviceType: "CLEANING",
                status: "IN_PROGRESS",
                dueDate: base.dueDate,
                overdue: false,
                vessel: base.vessel,
              },
            ],
            ordersCount: 1,
          },
        }),
      ),
      api.query(VESSEL_OPTIONS, () =>
        HttpResponse.json({ data: { vessels: [] } }),
      ),
      orderDetail(base),
    );
    const user = userEvent.setup();

    const { router } = renderApp("/orders");
    await user.click(
      await screen.findByRole("link", { name: "Clean the hull" }),
    );

    expect(router.state.location.pathname).toBe("/orders/order-1");
    expect(
      await screen.findByRole("heading", { name: "Clean the hull" }),
    ).toBeInTheDocument();
  });
});
