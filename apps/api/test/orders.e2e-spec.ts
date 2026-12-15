import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { configureApp } from "./../src/app.setup";
import { PrismaService } from "./../src/prisma/prisma.service";
import { weekStartOf } from "./../src/common/week";
import { createUserAndLogin, graphql, runId } from "./auth-helpers";

/**
 * Runs the real app against the test database (see test-database.ts).
 * The suite creates its own users (logged in through the real login) and
 * vessel, and deletes everything it created afterwards.
 */
describe("Orders GraphQL API (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Unique per run, so leftovers from an aborted run can't collide.
  const run = runId();
  const ids = {
    lead: `e2e-${run}-lead`,
    cleaner: `e2e-${run}-cleaner`,
    protector: `e2e-${run}-protector`,
    teamLead: `e2e-${run}-team-lead`,
    otherTeamLead: `e2e-${run}-other-team-lead`,
    vessel: `e2e-${run}-vessel`,
    otherVessel: `e2e-${run}-other-vessel`,
  };

  // One GraphQL client per user, each sending that user's token.
  type Gql = ReturnType<typeof graphql>;
  let asLead: Gql;
  let asCleaner: Gql;
  let asProtector: Gql;
  let asTeamLead: Gql;
  let asOtherTeamLead: Gql;

  const ORDER_FIELDS = `
    id title status serviceType overdue dueDate
    vessel { id }
    createdBy { id }
    team { id }
    history { status note author { id } }
    comments { text source author { id } }
    cleaningDetails { method surface }
    protectionDetails { kind materials coatingProduct layers }
  `;

  const createOrder = (input: Record<string, unknown>, as = asLead) =>
    as(
      `mutation ($input: CreateOrderInput!) { createOrder(input: $input) { ${ORDER_FIELDS} } }`,
      { input },
    );

  const addStatusUpdate = (input: Record<string, unknown>, as = asCleaner) =>
    as(
      `mutation ($input: AddStatusUpdateInput!) { addStatusUpdate(input: $input) { ${ORDER_FIELDS} } }`,
      { input },
    );

  const daysFromNow = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString();

  const cleaningOrder = (overrides: Record<string, unknown> = {}) => ({
    title: "E2E hull cleaning",
    serviceType: "CLEANING",
    shipyard: "Elbe Werft",
    startDate: daysFromNow(-1),
    dueDate: daysFromNow(3),
    vesselId: ids.vessel,
    cleaning: { method: "High-pressure water", surface: "Hull" },
    teamIds: [ids.cleaner],
    ...overrides,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    asLead = graphql(
      app,
      await createUserAndLogin(app, {
        id: ids.lead,
        role: "PROJECT_LEAD",
        serviceTypes: ["CLEANING", "PROTECTION"],
      }),
    );
    asCleaner = graphql(
      app,
      await createUserAndLogin(app, {
        id: ids.cleaner,
        role: "WORKER",
        serviceTypes: ["CLEANING"],
      }),
    );
    asProtector = graphql(
      app,
      await createUserAndLogin(app, {
        id: ids.protector,
        role: "WORKER",
        serviceTypes: ["PROTECTION"],
      }),
    );
    asTeamLead = graphql(
      app,
      await createUserAndLogin(app, {
        id: ids.teamLead,
        role: "TEAM_LEAD",
        serviceTypes: ["CLEANING"],
      }),
    );
    asOtherTeamLead = graphql(
      app,
      await createUserAndLogin(app, {
        id: ids.otherTeamLead,
        role: "TEAM_LEAD",
        serviceTypes: ["CLEANING"],
      }),
    );
    await prisma.vessel.createMany({
      data: [
        { id: ids.vessel, name: "E2E Vessel", teamLeadId: ids.teamLead },
        {
          id: ids.otherVessel,
          name: "E2E Other Vessel",
          teamLeadId: ids.otherTeamLead,
        },
      ],
    });
    // Workers only see orders on vessels they're planned on this week.
    await prisma.crewAssignment.createMany({
      data: [ids.cleaner, ids.protector].map((userId) => ({
        userId,
        vesselId: ids.vessel,
        weekStart: weekStartOf(new Date()),
      })),
    });
  });

  afterAll(async () => {
    // Orders first: they reference the vessel and users. Deleting an order
    // cascades to its details, team and history.
    await prisma.order.deleteMany({ where: { vesselId: ids.vessel } });
    await prisma.crewAssignment.deleteMany({ where: { vesselId: ids.vessel } });
    await prisma.vessel.deleteMany({
      where: { id: { in: [ids.vessel, ids.otherVessel] } },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [
            ids.lead,
            ids.cleaner,
            ids.protector,
            ids.teamLead,
            ids.otherTeamLead,
          ],
        },
      },
    });
    await app.close();
  });

  it("creates a cleaning order with its team and first history entry", async () => {
    const response = await createOrder(cleaningOrder());
    const order = response.body.data.createOrder;

    expect(order).toMatchObject({
      status: "PLANNED",
      serviceType: "CLEANING",
      overdue: false,
      vessel: { id: ids.vessel },
      createdBy: { id: ids.lead },
      team: [{ id: ids.cleaner }],
      history: [{ status: "PLANNED", note: null, author: { id: ids.lead } }],
      cleaningDetails: { method: "High-pressure water", surface: "Hull" },
      protectionDetails: null,
    });
  });

  it("creates a coating order with its coating fields", async () => {
    const response = await createOrder({
      title: "E2E antifouling",
      serviceType: "PROTECTION",
      shipyard: "Hafenwerft Nord",
      startDate: daysFromNow(0),
      dueDate: daysFromNow(5),
      vesselId: ids.vessel,
      protection: {
        kind: "COATING",
        coatingProduct: "Antifouling",
        layers: 2,
      },
      teamIds: [ids.protector],
    });

    expect(response.body.data.createOrder.protectionDetails).toEqual({
      kind: "COATING",
      materials: [],
      coatingProduct: "Antifouling",
      layers: 2,
    });
  });

  it("reports cross-field and nested validation errors together", async () => {
    const response = await createOrder(
      cleaningOrder({
        startDate: daysFromNow(5),
        dueDate: daysFromNow(1),
        cleaning: { method: "", surface: "Hull" },
      }),
    );
    const [error] = response.body.errors;

    // The nested rule (empty method) is caught by the ValidationPipe first;
    // the cross-field rules run in the service afterwards.
    expect(error.extensions.code).toBe("BAD_REQUEST");
    expect(error.extensions.validationErrors).toEqual([
      "cleaning.method should not be empty",
    ]);

    const crossField = await createOrder(
      cleaningOrder({ startDate: daysFromNow(5), dueDate: daysFromNow(1) }),
    );
    expect(crossField.body.errors[0].extensions.validationErrors).toEqual([
      "startDate must not be after dueDate",
    ]);
  });

  it("refuses a worker from another service area on the team", async () => {
    const response = await createOrder(
      cleaningOrder({ teamIds: [ids.protector] }),
    );
    const [error] = response.body.errors;
    expect(error.extensions.code).toBe("BAD_REQUEST");
    expect(error.extensions.validationErrors).toEqual([
      `${ids.protector} does not work in cleaning`,
    ]);
  });

  it("only lets project leads create orders", async () => {
    const response = await createOrder(cleaningOrder(), asCleaner);
    expect(response.body.errors[0].extensions.code).toBe("FORBIDDEN");
  });

  it("only lets the team and project leads update an order", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;

    // The protector isn't on this cleaning order's team.
    const outsider = await addStatusUpdate(
      { orderId, status: "IN_PROGRESS" },
      asProtector,
    );
    expect(outsider.body.errors[0].extensions.code).toBe("FORBIDDEN");

    const byLead = await addStatusUpdate(
      { orderId, status: "IN_PROGRESS", note: "Started by the lead" },
      asLead,
    );
    expect(byLead.body.data.addStatusUpdate.history.at(-1).author).toEqual({
      id: ids.lead,
    });
  });

  it("lets a team lead update orders on his own vessel, even when he isn't on the team", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;

    const response = await addStatusUpdate(
      { orderId, status: "PLANNED", note: "Scaffolding goes up tomorrow" },
      asTeamLead,
    );
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.addStatusUpdate.history.at(-1)).toEqual({
      status: "PLANNED",
      note: "Scaffolding goes up tomorrow",
      author: { id: ids.teamLead },
    });
  });

  it("doesn't let a team lead update another vessel's order", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;

    const response = await addStatusUpdate(
      { orderId, status: "IN_PROGRESS" },
      asOtherTeamLead,
    );
    // He can't see that vessel, so the order looks unknown to him, the same
    // answer as for an id that doesn't exist (see vessel-scope.ts).
    expect(response.body.errors[0].extensions.code).toBe("NOT_FOUND");
  });

  it("tells each viewer whether they may update the order (viewerCanUpdate)", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;
    const viewerCanUpdate = async (as: Gql) => {
      const response = await as(
        "query ($id: ID!) { order(id: $id) { viewerCanUpdate } }",
        { id: orderId },
      );
      expect(response.body.errors).toBeUndefined();
      return response.body.data.order.viewerCanUpdate;
    };

    expect(await viewerCanUpdate(asLead)).toBe(true);
    expect(await viewerCanUpdate(asCleaner)).toBe(true); // on the team
    // The vessel's team lead, though he isn't on the order's team.
    expect(await viewerCanUpdate(asTeamLead)).toBe(true);
    // Planned on the vessel, so he sees the order, but not on its team.
    expect(await viewerCanUpdate(asProtector)).toBe(false);
  });

  it("walks an order through PLANNED → IN_PROGRESS → DONE", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;

    const skip = await addStatusUpdate({
      orderId,
      status: "DONE",
    });
    expect(skip.body.errors[0].extensions.validationErrors).toEqual([
      "Cannot change status from PLANNED to DONE",
    ]);

    await addStatusUpdate({
      orderId,
      status: "IN_PROGRESS",
    });
    await addStatusUpdate({
      orderId,
      status: "IN_PROGRESS",
      note: "Port side done",
    });
    const done = await addStatusUpdate({
      orderId,
      status: "DONE",
      note: "Finished",
    });

    const order = done.body.data.addStatusUpdate;
    expect(order.status).toBe("DONE");
    expect(order.history.map((h: { status: string }) => h.status)).toEqual([
      "PLANNED",
      "IN_PROGRESS",
      "IN_PROGRESS",
      "DONE",
    ]);
  });

  it("computes overdue and filters on it", async () => {
    const late = await createOrder(
      cleaningOrder({
        title: "E2E late order",
        startDate: daysFromNow(-5),
        dueDate: daysFromNow(-1),
      }),
    );
    const lateId = late.body.data.createOrder.id;
    expect(late.body.data.createOrder.overdue).toBe(true);

    const overdue = await asCleaner(
      "query ($vesselId: ID) { orders(vesselId: $vesselId, overdue: true) { id overdue } }",
      { vesselId: ids.vessel },
    );
    expect(overdue.body.data.orders).toEqual([{ id: lateId, overdue: true }]);
  });

  it("lists open orders before done ones, even when those are older", async () => {
    const { id: vesselId } = await prisma.vessel.create({
      data: { name: "E2E sorting vessel" },
    });
    const orderDue = (daysAhead: number, status: "PLANNED" | "DONE") =>
      prisma.order.create({
        data: {
          title: `E2E sorted ${daysAhead}`,
          status,
          serviceType: "CLEANING",
          shipyard: "E2E yard",
          startDate: daysFromNow(-30),
          dueDate: daysFromNow(daysAhead),
          vesselId,
          createdById: ids.lead,
        },
      });
    const oldDone = await orderDue(-20, "DONE");
    const recentDone = await orderDue(-10, "DONE");
    const soon = await orderDue(1, "PLANNED");
    const later = await orderDue(5, "PLANNED");

    const list = async (skip: number, take: number) => {
      const response = await asLead(
        "query ($vesselId: ID, $skip: Int, $take: Int) { orders(vesselId: $vesselId, skip: $skip, take: $take) { id } }",
        { vesselId, skip, take },
      );
      return response.body.data.orders.map((order: { id: string }) => order.id);
    };

    expect(await list(0, 10)).toEqual([
      soon.id,
      later.id,
      recentDone.id,
      oldDone.id,
    ]);
    // A page that spans both groups repeats and loses nothing.
    expect(await list(1, 2)).toEqual([later.id, recentDone.id]);

    await prisma.order.deleteMany({ where: { vesselId } });
    await prisma.vessel.delete({ where: { id: vesselId } });
  });

  it("pages orders with the same due date and creation time without repeating or losing any", async () => {
    const vessel = await prisma.vessel.create({
      data: { id: `e2e-${run}-ties-vessel`, name: "Ties", imoNumber: null },
    });
    const sameTime = new Date();
    const due = new Date(Date.now() + 5 * 86_400_000);
    const make = (suffix: string, status: "PLANNED" | "DONE") =>
      prisma.order.create({
        data: {
          id: `e2e-${run}-ties-${status}-${suffix}`,
          title: `Tie ${suffix}`,
          status,
          serviceType: "CLEANING",
          shipyard: "E2E yard",
          startDate: sameTime,
          dueDate: due,
          createdAt: sameTime,
          vesselId: vessel.id,
          createdById: ids.lead,
        },
      });
    // Created in the opposite order of their ids, so only an explicit
    // tie-breaker gives the expected sequence.
    for (const suffix of ["d", "c", "b", "a"]) {
      await make(suffix, "PLANNED");
      await make(suffix, "DONE");
    }

    const page = async (skip: number, take: number) => {
      const response = await asLead(
        "query ($vesselId: ID, $skip: Int, $take: Int) { orders(vesselId: $vesselId, skip: $skip, take: $take) { id } }",
        { vesselId: vessel.id, skip, take },
      );
      return response.body.data.orders.map((order: { id: string }) => order.id);
    };

    const pages = [
      ...(await page(0, 3)),
      ...(await page(3, 3)),
      ...(await page(6, 3)),
    ];
    // Open orders by id ascending, then done orders by id descending.
    const expected = [
      ...["a", "b", "c", "d"].map((x) => `e2e-${run}-ties-PLANNED-${x}`),
      ...["d", "c", "b", "a"].map((x) => `e2e-${run}-ties-DONE-${x}`),
    ];
    expect(pages).toEqual(expected);

    await prisma.order.deleteMany({ where: { vesselId: vessel.id } });
    await prisma.vessel.delete({ where: { id: vessel.id } });
  });

  it("never moves the status backwards when two updates arrive at the same time", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;

    const [forward, sideways] = await Promise.all([
      addStatusUpdate({ orderId, status: "IN_PROGRESS" }, asLead),
      addStatusUpdate(
        { orderId, status: "PLANNED", note: "Same time" },
        asLead,
      ),
    ]);

    // Each one either succeeds or is told to try again; nothing else.
    for (const response of [forward, sideways]) {
      const code = response.body.errors?.[0]?.extensions.code;
      expect([undefined, "CONFLICT"]).toContain(code);
    }
    expect(forward.body.errors).toBeUndefined();

    const final = await asLead(
      "query ($id: ID!) { order(id: $id) { status history { status } } }",
      { id: orderId },
    );
    const { status, history } = final.body.data.order;
    expect(status).toBe("IN_PROGRESS");
    const statuses = history.map((entry: { status: string }) => entry.status);
    expect(statuses.lastIndexOf("PLANNED")).toBeLessThan(
      statuses.indexOf("IN_PROGRESS"),
    );
  });

  it("doesn't store a blank note on a status change", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;

    const response = await addStatusUpdate(
      { orderId, status: "IN_PROGRESS", note: "   " },
      asLead,
    );
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.addStatusUpdate.history.at(-1).note).toBeNull();
  });

  describe("sorting and counting", () => {
    // A team lead of his own two vessels, plus a vessel he can't see. Ids and
    // creation times are set, so every tie-breaker has a known answer.
    const sortIds = {
      teamLead: `e2e-${run}-sort-team-lead`,
      alpha: `e2e-${run}-sort-alpha`,
      bravo: `e2e-${run}-sort-bravo`,
      hidden: `e2e-${run}-sort-hidden`,
      a1: `e2e-${run}-sort-a1`,
      a2: `e2e-${run}-sort-a2`,
      b1: `e2e-${run}-sort-b1`,
      b2: `e2e-${run}-sort-b2`,
      h1: `e2e-${run}-sort-h1`,
    };
    let asSortTeamLead: Gql;

    const ORDERS = `
      query ($sort: OrderSortInput, $vesselId: ID, $skip: Int, $take: Int) {
        orders(sort: $sort, vesselId: $vesselId, skip: $skip, take: $take) { id }
      }`;
    const COUNT = `
      query ($status: OrderStatus, $vesselId: ID) {
        ordersCount(status: $status, vesselId: $vesselId)
      }`;

    const sorted = async (
      sort: Record<string, unknown>,
      as: Gql = asSortTeamLead,
      paging: { skip?: number; take?: number } = {},
    ) => {
      const response = await as(ORDERS, { sort, ...paging });
      return response.body.data.orders.map((order: { id: string }) => order.id);
    };
    const count = async (as: Gql, variables: Record<string, unknown> = {}) =>
      (await as(COUNT, variables)).body.data.ordersCount;

    beforeAll(async () => {
      asSortTeamLead = graphql(
        app,
        await createUserAndLogin(app, {
          id: sortIds.teamLead,
          role: "TEAM_LEAD",
          serviceTypes: ["CLEANING"],
        }),
      );
      await prisma.vessel.createMany({
        data: [
          {
            id: sortIds.alpha,
            name: `E2E ${run} Alpha`,
            teamLeadId: sortIds.teamLead,
          },
          {
            id: sortIds.bravo,
            name: `E2E ${run} Bravo`,
            teamLeadId: sortIds.teamLead,
          },
          { id: sortIds.hidden, name: `E2E ${run} Hidden` },
        ],
      });
      const now = Date.now();
      const order = (
        id: string,
        vesselId: string,
        status: "PLANNED" | "IN_PROGRESS" | "DONE",
        dueInDays: number,
        createdMinutesAgo: number,
      ) => ({
        id,
        title: `E2E ${id}`,
        status,
        serviceType: "CLEANING" as const,
        shipyard: "E2E yard",
        startDate: daysFromNow(-30),
        // From one fixed moment, so equal days are a real tie.
        dueDate: new Date(now + dueInDays * 86_400_000),
        createdAt: new Date(now - createdMinutesAgo * 60_000),
        vesselId,
        createdById: ids.lead,
      });
      await prisma.order.createMany({
        data: [
          order(sortIds.a1, sortIds.alpha, "PLANNED", 5, 50),
          order(sortIds.a2, sortIds.alpha, "DONE", -3, 40),
          order(sortIds.b1, sortIds.bravo, "IN_PROGRESS", 1, 30),
          order(sortIds.b2, sortIds.bravo, "PLANNED", 1, 20),
          order(sortIds.h1, sortIds.hidden, "PLANNED", 2, 10),
        ],
      });
    });

    afterAll(async () => {
      const vesselIds = [sortIds.alpha, sortIds.bravo, sortIds.hidden];
      await prisma.order.deleteMany({ where: { vesselId: { in: vesselIds } } });
      await prisma.vessel.deleteMany({ where: { id: { in: vesselIds } } });
      await prisma.user.delete({ where: { id: sortIds.teamLead } });
    });

    it("sorts on the due date, with the id breaking ties", async () => {
      const { a1, a2, b1, b2 } = sortIds;
      expect(await sorted({ field: "DUE_DATE" })).toEqual([a2, b1, b2, a1]);
      expect(await sorted({ field: "DUE_DATE", direction: "DESC" })).toEqual([
        a1,
        b1,
        b2,
        a2,
      ]);
    });

    it("sorts on the vessel's name, soonest due first within a vessel", async () => {
      const { a1, a2, b1, b2 } = sortIds;
      expect(await sorted({ field: "VESSEL" })).toEqual([a2, a1, b1, b2]);
      expect(await sorted({ field: "VESSEL", direction: "DESC" })).toEqual([
        b1,
        b2,
        a2,
        a1,
      ]);
    });

    it("sorts on the status in the order of the flow, not the alphabet", async () => {
      const { a1, a2, b1, b2 } = sortIds;
      expect(await sorted({ field: "STATUS" })).toEqual([b2, a1, b1, a2]);
    });

    it("sorts on when the order was created", async () => {
      const { a1, a2, b1, b2 } = sortIds;
      expect(await sorted({ field: "CREATED_AT", direction: "DESC" })).toEqual([
        b2,
        b1,
        a2,
        a1,
      ]);
    });

    it("pages through a sorted list without repeating or losing an order", async () => {
      const sort = { field: "VESSEL" };
      const pages = [
        ...(await sorted(sort, asSortTeamLead, { skip: 0, take: 3 })),
        ...(await sorted(sort, asSortTeamLead, { skip: 3, take: 3 })),
      ];
      expect(pages).toEqual(await sorted(sort));
    });

    it("counts the orders the list would show, over all pages", async () => {
      expect(await count(asSortTeamLead)).toBe(4);
      expect(await count(asSortTeamLead, { status: "PLANNED" })).toBe(2);
      expect(await count(asSortTeamLead, { vesselId: sortIds.alpha })).toBe(2);
    });

    it("leaves vessels out of sight out of the list and the count", async () => {
      const onHidden = { vesselId: sortIds.hidden };
      expect(await count(asLead, onHidden)).toBe(1);
      expect(await count(asSortTeamLead, onHidden)).toBe(0);
      const list = await asSortTeamLead(ORDERS, {
        sort: { field: "DUE_DATE" },
        ...onHidden,
      });
      expect(list.body.data.orders).toEqual([]);
    });

    it("refuses a sort code the API doesn't know", async () => {
      const response = await asSortTeamLead(ORDERS, {
        sort: { field: "PRICE" },
      });
      expect(response.body.errors[0].extensions.code).toBe("BAD_USER_INPUT");
    });
  });

  it("lets project leads add comments that the team can read", async () => {
    const created = await createOrder(cleaningOrder());
    const orderId = created.body.data.createOrder.id;
    const addComment = (input: Record<string, unknown>, as = asLead) =>
      as(
        `mutation ($input: AddOrderCommentInput!) { addOrderComment(input: $input) { comments { text source author { id } } } }`,
        { input },
      );

    await addComment({ orderId, text: "Crane booked until 10:00" });
    const second = await addComment({
      orderId,
      text: "Access via gate 3",
      source: "Hafenwerft Nord, by mail",
    });
    // Oldest first.
    expect(second.body.data.addOrderComment.comments).toEqual([
      {
        text: "Crane booked until 10:00",
        source: null,
        author: { id: ids.lead },
      },
      {
        text: "Access via gate 3",
        source: "Hafenwerft Nord, by mail",
        author: { id: ids.lead },
      },
    ]);

    // A worker on the team can read them…
    const read = await asCleaner(
      "query ($id: ID!) { order(id: $id) { commentCount comments { text } } }",
      { id: orderId },
    );
    expect(read.body.data.order.comments).toHaveLength(2);
    expect(read.body.data.order.commentCount).toBe(2);

    // …but not write them, and blank or unknown input is rejected.
    const byWorker = await addComment({ orderId, text: "Hi" }, asCleaner);
    expect(byWorker.body.errors[0].extensions.code).toBe("FORBIDDEN");
    const blank = await addComment({ orderId, text: "   " });
    expect(blank.body.errors[0].extensions.code).toBe("BAD_REQUEST");
    const unknown = await addComment({ orderId: "nope", text: "Hi" });
    expect(unknown.body.errors[0].extensions.code).toBe("NOT_FOUND");
  });

  it("adds and removes team members", async () => {
    const created = await createOrder(cleaningOrder({ teamIds: [] }));
    const orderId = created.body.data.createOrder.id;
    const teamMutation = (name: string, as = asLead) =>
      as(
        `mutation ($orderId: ID!, $userId: ID!) { ${name}(orderId: $orderId, userId: $userId) { team { id } } }`,
        { orderId, userId: ids.cleaner },
      );

    const added = await teamMutation("assignTeamMember");
    expect(added.body.data.assignTeamMember.team).toEqual([
      { id: ids.cleaner },
    ]);
    // Assigning twice changes nothing.
    const again = await teamMutation("assignTeamMember");
    expect(again.body.data.assignTeamMember.team).toHaveLength(1);

    const removed = await teamMutation("removeTeamMember");
    expect(removed.body.data.removeTeamMember.team).toEqual([]);

    // Workers can't change teams.
    const byWorker = await teamMutation("assignTeamMember", asCleaner);
    expect(byWorker.body.errors[0].extensions.code).toBe("FORBIDDEN");
  });

  it("hides other people's emails wherever a user appears", async () => {
    const created = await createOrder(cleaningOrder());
    const response = await asCleaner(
      "query ($id: ID!) { order(id: $id) { createdBy { email } team { email } } }",
      { id: created.body.data.createOrder.id },
    );
    expect(response.body.data.order).toEqual({
      createdBy: { email: null }, // the project lead's
      team: [{ email: `${ids.cleaner}@hullops.example` }], // his own
    });
  });

  it("lists users by service area", async () => {
    const response = await asLead("{ users(serviceType: PROTECTION) { id } }");
    const userIds = response.body.data.users.map((u: { id: string }) => u.id);
    expect(userIds).toEqual(expect.arrayContaining([ids.lead, ids.protector]));
    expect(userIds).not.toContain(ids.cleaner);
  });
});
