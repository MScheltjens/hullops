import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { configureApp } from "./../src/app.setup";
import { QUERY_LIMITS } from "./../src/graphql/query-limits";
import { PrismaService } from "./../src/prisma/prisma.service";
import { createUserAndLogin, graphql, runId } from "./auth-helpers";

/**
 * One request may not be arbitrarily big: aliases can repeat an expensive
 * field dozens of times (docs/adr/0009-graphql-query-limits.md).
 */
describe("GraphQL query limits (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let asLead: ReturnType<typeof graphql>;
  const leadId = `e2e-limits-${runId()}`;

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
        id: leadId,
        role: "PROJECT_LEAD",
        serviceTypes: [],
      }),
    );
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: leadId } });
    await app.close();
  });

  /** `a0: orders(take: 100) { … } a1: …`, the abuse the limit is for. */
  const aliasedOrders = (count: number) =>
    Array.from(
      { length: count },
      (_, i) => `a${i}: orders(take: 100) { id history { photos { url } } }`,
    ).join(" ");

  it("refuses an aliased query over the limit with BAD_REQUEST and a clear message", async () => {
    const count = QUERY_LIMITS.rootFields + 1;

    const response = await asLead(`{ ${aliasedOrders(count)} }`);

    // Apollo answers a query that fails validation with HTTP 400.
    expect(response.status).toBe(400);
    expect(response.body.data).toBeUndefined();
    expect(response.body.errors).toHaveLength(1);
    expect(response.body.errors[0].message).toBe(
      `Query has ${count} root fields; the limit is ${QUERY_LIMITS.rootFields}. Split it into several requests.`,
    );
    expect(response.body.errors[0].extensions.code).toBe("BAD_REQUEST");
  });

  it("accepts an aliased query at the limit", async () => {
    const response = await asLead(
      `{ ${aliasedOrders(QUERY_LIMITS.rootFields)} }`,
    );

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
  });

  it("accepts the biggest query the apps send (the order detail)", async () => {
    // Same shape as apps/web/src/app/(app)/orders/[id]/page.tsx, which has
    // the most fields of all client queries (50, depth 4).
    const response = await asLead(`{ order(id: "does-not-exist") {
      id title status serviceType overdue dueDate shipyard berth commentCount
      description areaSqm startDate vessel { name imoNumber }
      createdBy { name } team { id name }
      cleaningDetails { method surface }
      protectionDetails { kind materials }
      history { status note createdAt author { name } photos { url } }
      comments { id text source createdAt author { name } } } }`);

    expect(response.status).toBe(200);
    expect(response.body.errors).toBeUndefined();
  });

  it("still serves introspection requests in development", async () => {
    const response = await asLead("{ __schema { queryType { name } } }");

    expect(response.status).toBe(200);
    expect(response.body.data.__schema.queryType.name).toBe("Query");
  });
});
