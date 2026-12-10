import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import request from "supertest";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { configureApp } from "./../src/app.setup";
import { PrismaService } from "./../src/prisma/prisma.service";
import { addWeeks, formatDateOnly, weekStartOf } from "./../src/common/week";
import { createUserAndLogin, graphql, runId } from "./auth-helpers";

/**
 * The MCP endpoint, through the official MCP client: the same code Claude
 * Code and other clients use, over real HTTP against a listening app.
 */
describe("MCP server (e2e)", () => {
  let app: INestApplication<App>;
  let url: URL;
  let token: string;
  const id = `mcp-${runId()}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    // A real port, because the MCP client speaks HTTP, not supertest.
    await app.listen(0);
    url = new URL("/mcp", await app.getUrl());
    token = await createUserAndLogin(app, {
      id,
      role: "PROJECT_LEAD",
      serviceTypes: ["CLEANING"],
    });
  });

  afterAll(async () => {
    // Tokens go with their users (onDelete: Cascade).
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { id: { in: [id, `${id}-leaver`] } } });
    await app.close();
  });

  /** A client logged in with the given bearer token. */
  async function connect(bearer: string): Promise<Client> {
    const client = new Client({ name: "hullops-e2e", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(url, {
        authProvider: { token: async () => bearer },
      }),
    );
    return client;
  }

  it("refuses a request without a token with 401", () => {
    return request(app.getHttpServer())
      .post("/mcp")
      .send({ jsonrpc: "2.0", id: 1, method: "tools/list" })
      .expect(401);
  });

  it("refuses an invalid token with 401", () => {
    return request(app.getHttpServer())
      .post("/mcp")
      .set("Authorization", "Bearer not-a-real-token")
      .send({ jsonrpc: "2.0", id: 1, method: "tools/list" })
      .expect(401);
  });

  it("lists the ping tool as read-only", async () => {
    const client = await connect(token);
    const { tools } = await client.listTools();
    expect(tools).toContainEqual(
      expect.objectContaining({
        name: "ping",
        annotations: expect.objectContaining({ readOnlyHint: true }),
      }),
    );
    await client.close();
  });

  it("ping answers with the logged-in user", async () => {
    const client = await connect(token);
    const result = await client.callTool({ name: "ping", arguments: {} });
    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: "text", text: `pong: ${id} (PROJECT_LEAD)` },
    ]);
    await client.close();
  });

  describe("read tools (#42)", () => {
    // Per role a user of its own. The team lead leads Alpha, not Bravo; the
    // worker is planned on Alpha this week.
    const ids = {
      teamLead: `${id}-team-lead`,
      worker: `${id}-worker`,
      hr: `${id}-hr`,
      alpha: `${id}-alpha`,
      bravo: `${id}-bravo`,
      onAlpha: `${id}-order-alpha`,
      onBravo: `${id}-order-bravo`,
      onBravo2: `${id}-order-bravo-2`,
    };
    const bearer: Record<"teamLead" | "worker" | "hr", string> = {
      teamLead: "",
      worker: "",
      hr: "",
    };
    const monday = weekStartOf(new Date());
    // Any day of the week works; the tool works out the Monday.
    const wednesday = formatDateOnly(
      new Date(monday.getTime() + 2 * 86_400_000),
    );

    async function call(
      as: string,
      name: string,
      args: Record<string, unknown> = {},
    ) {
      const client = await connect(as);
      const result = await client.callTool({ name, arguments: args });
      await client.close();
      return result;
    }

    async function toolNames(as: string) {
      const client = await connect(as);
      const { tools } = await client.listTools();
      await client.close();
      return tools.map((tool) => tool.name).sort();
    }

    beforeAll(async () => {
      const prisma = app.get(PrismaService);
      for (const [key, role] of [
        ["teamLead", "TEAM_LEAD"],
        ["worker", "WORKER"],
        ["hr", "HR"],
      ] as const) {
        bearer[key] = await createUserAndLogin(app, {
          id: ids[key],
          role,
          serviceTypes: ["CLEANING"],
        });
      }
      await prisma.vessel.createMany({
        data: [
          { id: ids.alpha, name: `MCP ${id} Alpha`, teamLeadId: ids.teamLead },
          { id: ids.bravo, name: `MCP ${id} Bravo` },
        ],
      });
      const order = (
        orderId: string,
        vesselId: string,
        status: "PLANNED" | "DONE",
      ) =>
        prisma.order.create({
          data: {
            id: orderId,
            title: `MCP ${orderId}`,
            status,
            serviceType: "CLEANING",
            shipyard: "MCP yard",
            startDate: addWeeks(monday, -1),
            dueDate: addWeeks(monday, 1),
            vesselId,
            createdById: id,
            cleaningDetails: { create: { method: "Manual", surface: "Deck" } },
            assignments: { create: [{ userId: ids.worker }] },
            statusUpdates: { create: [{ status: "PLANNED", authorId: id }] },
          },
        });
      await order(ids.onAlpha, ids.alpha, "PLANNED");
      await order(ids.onBravo, ids.bravo, "DONE");
      await order(ids.onBravo2, ids.bravo, "PLANNED");
      await prisma.crewAssignment.create({
        data: { userId: ids.worker, vesselId: ids.alpha, weekStart: monday },
      });
      await prisma.staffingRequest.create({
        data: {
          weekStart: monday,
          workersNeeded: 2,
          vesselId: ids.alpha,
          enteredById: ids.teamLead,
          requestedWorkers: { create: [{ userId: ids.worker }] },
        },
      });
    });

    afterAll(async () => {
      const prisma = app.get(PrismaService);
      const vesselIds = [ids.alpha, ids.bravo];
      await prisma.order.deleteMany({ where: { vesselId: { in: vesselIds } } });
      await prisma.staffingRequestWorker.deleteMany({
        where: { request: { vesselId: { in: vesselIds } } },
      });
      await prisma.staffingRequest.deleteMany({
        where: { vesselId: { in: vesselIds } },
      });
      await prisma.crewAssignment.deleteMany({
        where: { vesselId: { in: vesselIds } },
      });
      await prisma.vessel.deleteMany({ where: { id: { in: vesselIds } } });
      await prisma.user.deleteMany({
        where: { id: { in: [ids.teamLead, ids.worker, ids.hr] } },
      });
    });

    it("offers each role only the tools it may use, all read-only", async () => {
      const client = await connect(token);
      const { tools } = await client.listTools();
      await client.close();
      for (const tool of tools) {
        expect(tool.annotations?.readOnlyHint).toBe(true);
      }

      const reads = ["get_order", "list_orders", "list_vessels"];
      expect(await toolNames(token)).toEqual(
        ["get_staffing", ...reads, "ping"].sort(),
      );
      expect(await toolNames(bearer.teamLead)).toContain("get_staffing");
      // Workers see the work, not the weekly planning.
      expect(await toolNames(bearer.worker)).toEqual([...reads, "ping"].sort());
      // HR has no business with the work at all.
      expect(await toolNames(bearer.hr)).toEqual(["ping"]);
    });

    it("refuses a tool the role doesn't have, as if it didn't exist", async () => {
      const client = await connect(bearer.hr);
      await expect(
        client.callTool({ name: "list_orders", arguments: {} }),
      ).rejects.toThrow("Tool list_orders not found");
      await client.close();
    });

    it("list_orders filters, counts and shows codes, not labels", async () => {
      const result = await call(token, "list_orders", {
        vesselId: ids.alpha,
        status: "PLANNED",
      });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toEqual({
        total: 1,
        skip: 0,
        take: 20,
        orders: [
          expect.objectContaining({
            id: ids.onAlpha,
            status: "PLANNED",
            serviceType: "CLEANING",
            overdue: false,
            vessel: { id: ids.alpha, name: `MCP ${id} Alpha` },
            team: [{ id: ids.worker, name: ids.worker }],
          }),
        ],
      });
    });

    it("list_orders sorts and pages exactly like the orders query", async () => {
      const sort = { field: "CREATED_AT", direction: "DESC" };
      const viaGraphql = await graphql(app, token)(
        `query ($sort: OrderSortInput, $vesselId: ID) {
          orders(sort: $sort, vesselId: $vesselId, skip: 1, take: 1) { id }
          ordersCount(vesselId: $vesselId)
        }`,
        // One vessel of this test's own: other suites add orders meanwhile.
        { sort, vesselId: ids.bravo },
      );
      const viaMcp = await call(token, "list_orders", {
        vesselId: ids.bravo,
        sortBy: sort.field,
        sortDirection: sort.direction,
        skip: 1,
        take: 1,
      });
      const { total, orders } = viaMcp.structuredContent as {
        total: number;
        orders: { id: string }[];
      };
      expect(orders.map((order) => order.id)).toEqual(
        viaGraphql.body.data.orders.map((order: { id: string }) => order.id),
      );
      expect(orders).toHaveLength(1);
      expect(total).toBe(2);
      expect(total).toBe(viaGraphql.body.data.ordersCount);
    });

    it("list_orders shows a team lead only his own vessels' orders", async () => {
      const result = await call(bearer.teamLead, "list_orders");
      const { total, orders } = result.structuredContent as {
        total: number;
        orders: { id: string }[];
      };
      expect(total).toBe(1);
      expect(orders.map((order) => order.id)).toEqual([ids.onAlpha]);
    });

    it("get_order gives the order in full, without emails", async () => {
      const result = await call(token, "get_order", { orderId: ids.onAlpha });
      expect(result.structuredContent).toMatchObject({
        id: ids.onAlpha,
        cleaning: { method: "Manual", surface: "Deck" },
        protection: null,
        createdBy: { id, name: id },
        history: [{ status: "PLANNED", author: { id }, photoCount: 0 }],
        comments: [],
      });
      expect(JSON.stringify(result)).not.toContain("@hullops.example");
    });

    it("get_order answers an order out of sight like an unknown one", async () => {
      const hidden = await call(bearer.teamLead, "get_order", {
        orderId: ids.onBravo,
      });
      const unknown = await call(bearer.teamLead, "get_order", {
        orderId: `${id}-nope`,
      });
      expect(hidden.isError).toBe(true);
      expect(unknown.isError).toBe(true);
      expect(hidden.content).toEqual([
        {
          type: "text",
          text: `No order with id ${ids.onBravo} (or not visible to you)`,
        },
      ]);
    });

    it("list_vessels lists what the user may see, with the team lead", async () => {
      const result = await call(bearer.teamLead, "list_vessels");
      expect(result.structuredContent).toEqual({
        vessels: [
          {
            id: ids.alpha,
            name: `MCP ${id} Alpha`,
            imoNumber: null,
            vesselType: null,
            lengthM: null,
            teamLead: { id: ids.teamLead, name: ids.teamLead },
          },
        ],
      });
    });

    it("get_staffing combines the request and the crew for any day of the week", async () => {
      const result = await call(token, "get_staffing", {
        week: wednesday,
        vesselId: ids.alpha,
      });
      expect(result.structuredContent).toEqual({
        weekStart: formatDateOnly(monday),
        vessels: [
          {
            vessel: { id: ids.alpha, name: `MCP ${id} Alpha` },
            request: {
              workersNeeded: 2,
              workersActual: null,
              requestedByName: [{ id: ids.worker, name: ids.worker }],
              note: null,
              enteredBy: { id: ids.teamLead, name: ids.teamLead },
            },
            crew: [{ id: ids.worker, name: ids.worker }],
          },
        ],
      });
    });

    it("get_staffing answers for a visible vessel without plans, and refuses one out of sight", async () => {
      const empty = await call(token, "get_staffing", {
        week: wednesday,
        vesselId: ids.bravo,
      });
      expect(empty.structuredContent).toMatchObject({
        vessels: [{ vessel: { id: ids.bravo }, request: null, crew: [] }],
      });

      const hidden = await call(bearer.teamLead, "get_staffing", {
        week: wednesday,
        vesselId: ids.bravo,
      });
      expect(hidden.isError).toBe(true);
    });

    it("get_staffing refuses a date that isn't one", async () => {
      const result = await call(token, "get_staffing", { week: "2026-02-31" });
      expect(result.isError).toBe(true);
    });

    it("rejects input outside the schema, e.g. too large a page", async () => {
      const result = await call(token, "list_orders", { take: 1000 });
      expect(result.isError).toBe(true);
    });
  });

  describe("with a personal access token (#41)", () => {
    /** Creates a token through the real mutation, as the settings page does. */
    async function createAccessToken(jwt: string) {
      const response = await graphql(app, jwt)(
        `mutation ($input: CreatePersonalAccessTokenInput!) {
          createAccessToken(input: $input) { token accessToken { id } }
        }`,
        { input: { name: "e2e" } },
      );
      const { token: pat, accessToken } = response.body.data.createAccessToken;
      return { pat: pat as string, tokenId: accessToken.id as string };
    }

    const toolsList = (bearer: string) =>
      request(app.getHttpServer())
        .post("/mcp")
        .set("Authorization", `Bearer ${bearer}`)
        .send({ jsonrpc: "2.0", id: 1, method: "tools/list" });

    it("works with the rights of its owner, and records its use", async () => {
      const { pat, tokenId } = await createAccessToken(token);

      const client = await connect(pat);
      const result = await client.callTool({ name: "ping", arguments: {} });
      await client.close();

      expect(result.content).toEqual([
        { type: "text", text: `pong: ${id} (PROJECT_LEAD)` },
      ]);
      const stored = await app
        .get(PrismaService)
        .personalAccessToken.findUniqueOrThrow({ where: { id: tokenId } });
      expect(stored.lastUsedAt).not.toBeNull();
    });

    it("stops working once revoked", async () => {
      const { pat, tokenId } = await createAccessToken(token);
      await graphql(app, token)(
        "mutation ($id: ID!) { revokeAccessToken(id: $id) }",
        { id: tokenId },
      );
      await toolsList(pat).expect(401);
    });

    it("stops working at once when its owner is deactivated", async () => {
      // A user of its own, so the other tests keep an active one.
      const leaverId = `${id}-leaver`;
      const leaverJwt = await createUserAndLogin(app, {
        id: leaverId,
        role: "WORKER",
        serviceTypes: ["CLEANING"],
      });
      const { pat } = await createAccessToken(leaverJwt);

      await app
        .get(PrismaService)
        .user.update({ where: { id: leaverId }, data: { active: false } });

      await toolsList(pat).expect(401);
    });
  });
});
