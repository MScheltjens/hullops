import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { configureApp } from "./../src/app.setup";
import { SESSION_COOKIE } from "./../src/auth/session-cookie";
import { PrismaService } from "./../src/prisma/prisma.service";
import {
  TEST_PASSWORD,
  createUserAndLogin,
  graphql,
  runId,
} from "./auth-helpers";

/**
 * The cookie session for browser apps (startSession / endSession), through
 * the real app and test database. Decision: docs/adr/0003-auth-for-browser-clients.md.
 */
describe("Cookie session (e2e)", () => {
  let app: INestApplication<App>;
  const leadId = `e2e-${runId()}-session-lead`;
  const leadEmail = `${leadId}@hullops.example`;
  let leadToken: string;

  const START = `
    mutation ($input: LoginInput!) {
      startSession(input: $input) { expiresAt user { id role email } }
    }`;

  /** A GraphQL request as a browser sends it: with cookies, no header. */
  const withCookie = (cookie: string) => (query: string) =>
    request(app.getHttpServer())
      .post("/graphql")
      .set("Cookie", cookie)
      .send({ query });

  /** Logs in through startSession and returns the Set-Cookie line. */
  async function startSession(password = TEST_PASSWORD) {
    const response = await graphql(app)(START, {
      input: { email: leadEmail, password },
    });
    const setCookie = ([] as string[])
      .concat(response.headers["set-cookie"] ?? [])
      .find((line) => line.startsWith(`${SESSION_COOKIE}=`));
    return { response, setCookie };
  }

  /** "hullops_office_session=<jwt>", the part a browser sends back. */
  const cookiePair = (setCookie: string) => setCookie.split(";")[0];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    leadToken = await createUserAndLogin(app, {
      id: leadId,
      role: "PROJECT_LEAD",
      serviceTypes: ["CLEANING"],
    });
  });

  afterAll(async () => {
    await app.get(PrismaService).user.deleteMany({ where: { id: leadId } });
    await app.close();
  });

  it("sets an httpOnly, SameSite=Strict cookie for /graphql that expires with the token", async () => {
    const { response, setCookie } = await startSession();

    const { expiresAt, user } = response.body.data.startSession;
    expect(user).toEqual({
      id: leadId,
      role: "PROJECT_LEAD",
      email: leadEmail,
    });
    expect(setCookie).toBeDefined();
    const attributes = setCookie!.split(";").map((part) => part.trim());
    expect(attributes).toContain("HttpOnly");
    expect(attributes).toContain("SameSite=Strict");
    expect(attributes).toContain("Path=/graphql");
    // Not Secure outside production: local development runs on http.
    expect(attributes).not.toContain("Secure");
    const expires = attributes.find((part) => part.startsWith("Expires="));
    // Cookie dates have whole seconds.
    expect(
      Math.abs(
        new Date(expires!.slice("Expires=".length)).getTime() -
          new Date(expiresAt).getTime(),
      ),
    ).toBeLessThan(1000);
  });

  it("never puts the token in the answer", async () => {
    const { response, setCookie } = await startSession();
    const token = cookiePair(setCookie!).slice(`${SESSION_COOKIE}=`.length);
    expect(token).toMatch(/^eyJ/);
    expect(response.text).not.toContain(token);
  });

  it("logs in with the cookie alone", async () => {
    const { setCookie } = await startSession();
    const me = await withCookie(cookiePair(setCookie!))("{ me { id } }");
    expect(me.body.data.me).toEqual({ id: leadId });
  });

  it("sets no cookie for a wrong password", async () => {
    const { response, setCookie } = await startSession("not-the-password");
    expect(response.body.errors[0].extensions.code).toBe("UNAUTHENTICATED");
    expect(setCookie).toBeUndefined();
  });

  it("rejects a tampered cookie", async () => {
    const { setCookie } = await startSession();
    const me = await withCookie(`${cookiePair(setCookie!).slice(0, -2)}xx`)(
      "{ me { id } }",
    );
    expect(me.body.errors[0].extensions.code).toBe("UNAUTHENTICATED");
  });

  it("endSession tells the browser to delete the cookie, also without a session", async () => {
    const response = await graphql(app)("mutation { endSession }");
    expect(response.body.data.endSession).toBe(true);

    const cleared = ([] as string[])
      .concat(response.headers["set-cookie"] ?? [])
      .find((line) => line.startsWith(`${SESSION_COOKIE}=;`));
    expect(cleared).toBeDefined();
    // Same path as when it was set, or the browser keeps the old cookie.
    expect(cleared).toContain("Path=/graphql");
    expect(cleared).toContain("Expires=Thu, 01 Jan 1970");
  });

  it("uses the Authorization header, not the cookie, when both are sent", async () => {
    const { setCookie } = await startSession();
    const response = await request(app.getHttpServer())
      .post("/graphql")
      .set("Cookie", cookiePair(setCookie!))
      .set("Authorization", "Bearer not-a-real-token")
      .send({ query: "{ me { id } }" });
    expect(response.body.errors[0].extensions.code).toBe("UNAUTHENTICATED");
  });

  it("does not accept the cookie on /mcp", async () => {
    const { setCookie } = await startSession();
    await request(app.getHttpServer())
      .post("/mcp")
      .set("Cookie", cookiePair(setCookie!))
      .send({ jsonrpc: "2.0", id: 1, method: "tools/list" })
      .expect(401);
  });

  // CSRF: a form or a plain link on another site could only send "simple"
  // requests, which need no CORS preflight. Apollo's csrfPrevention refuses
  // those, so a cookie that does get sent along can't be used.
  describe("CSRF", () => {
    it("refuses a form-style POST (text/plain) with the cookie", async () => {
      const { setCookie } = await startSession();
      const response = await request(app.getHttpServer())
        .post("/graphql")
        .set("Cookie", cookiePair(setCookie!))
        .set("Content-Type", "text/plain")
        .send(JSON.stringify({ query: "mutation { endSession }" }));
      expect(response.status).toBe(400);
      expect(response.text).toMatch(/CSRF/i);
    });

    it("refuses a link-style GET with the cookie", async () => {
      const { setCookie } = await startSession();
      const response = await request(app.getHttpServer())
        .get("/graphql")
        .query({ query: "{ me { id } }" })
        .set("Cookie", cookiePair(setCookie!));
      expect(response.status).toBe(400);
      expect(response.text).toMatch(/CSRF/i);
    });
  });

  it("leaves login unchanged for server-side clients", async () => {
    const me = await graphql(app, leadToken)("{ me { id } }");
    expect(me.body.data.me).toEqual({ id: leadId });
  });
});
