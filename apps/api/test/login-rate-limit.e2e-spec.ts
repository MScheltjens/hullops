// First: sets the environment before AppModule reads it.
import {
  EMAIL_FAILURES,
  IP_ATTEMPTS,
  WINDOW_SECONDS,
} from "./login-rate-limit-env";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { configureApp } from "./../src/app.setup";
import { PrismaService } from "./../src/prisma/prisma.service";
import { TEST_PASSWORD, createUserAndLogin, runId } from "./auth-helpers";

/**
 * The limits on login and startSession, through the real app. Small numbers
 * and a short window (login-rate-limit-env.ts); the other suites run with
 * the limits out of the way (test/setup-env.ts).
 */
describe("Login rate limit (e2e)", () => {
  let app: INestApplication<App>;
  const run = runId();
  const userId = `e2e-${run}-rate-user`;
  const email = `${userId}@hullops.example`;

  const LOGIN = `mutation ($input: LoginInput!) { login(input: $input) { accessToken } }`;
  const START = `mutation ($input: LoginInput!) { startSession(input: $input) { expiresAt } }`;

  /** One attempt, from a given address (X-Forwarded-For, trusted below). */
  const attempt = (ip: string, who: string, password: string, query = LOGIN) =>
    request(app.getHttpServer())
      .post("/graphql")
      .set("X-Forwarded-For", ip)
      .send({ query, variables: { input: { email: who, password } } });

  const code = (response: request.Response): string | undefined =>
    response.body.errors?.[0]?.extensions?.code;

  const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    // This login is from the supertest connection's own address ("::ffff:127.0.0.1"
    // or 127.0.0.1, as nothing sent X-Forwarded-For), a key of its own.
    await createUserAndLogin(app, {
      id: userId,
      role: "WORKER",
      serviceTypes: ["CLEANING"],
    });
  });

  afterAll(async () => {
    await app.get(PrismaService).user.deleteMany({ where: { id: userId } });
    await app.close();
  });

  it("refuses the attempt after too many failures for one email, then lets it in after the window", async () => {
    for (let i = 0; i < EMAIL_FAILURES; i++) {
      const wrong = await attempt(`10.1.0.${i}`, email, "wrong-password");
      expect(code(wrong)).toBe("UNAUTHENTICATED");
    }

    // Even the right password is refused now, and from another address.
    const refused = await attempt("10.1.0.99", email, TEST_PASSWORD);
    expect(code(refused)).toBe("TOO_MANY_REQUESTS");
    expect(refused.body.data).toBeNull();

    await sleep(WINDOW_SECONDS * 1000 + 200);
    const ok = await attempt("10.1.0.99", email, TEST_PASSWORD);
    expect(ok.body.errors).toBeUndefined();
    expect(ok.body.data.login.accessToken).toEqual(expect.any(String));
  });

  it("limits startSession the same way, with no cookie set when refused", async () => {
    const other = `${userId}-other@hullops.example`;
    for (let i = 0; i < EMAIL_FAILURES; i++) {
      await attempt(`10.2.0.${i}`, other, "wrong-password", START);
    }
    const refused = await attempt("10.2.0.99", other, "wrong-password", START);
    expect(code(refused)).toBe("TOO_MANY_REQUESTS");
    expect(refused.headers["set-cookie"]).toBeUndefined();
  });

  it("limits one address, whatever emails it tries", async () => {
    const ip = "10.3.0.1";
    for (let i = 0; i < IP_ATTEMPTS; i++) {
      const response = await attempt(ip, `nobody${i}@hullops.example`, "x");
      expect(code(response)).toBe("UNAUTHENTICATED");
    }
    const refused = await attempt(ip, email, TEST_PASSWORD);
    expect(code(refused)).toBe("TOO_MANY_REQUESTS");

    // Another visitor is not affected.
    const other = await attempt("10.3.0.2", email, TEST_PASSWORD);
    expect(other.body.errors).toBeUndefined();
  });

  it("answers a refused attempt the same for an email that doesn't exist", async () => {
    const ghost = `ghost-${run}@hullops.example`;
    for (let i = 0; i < EMAIL_FAILURES; i++) {
      await attempt(`10.4.0.${i}`, ghost, "x");
    }
    // Unknown emails are limited like known ones: the limit says nothing
    // about whether an account exists.
    expect(code(await attempt("10.4.0.99", ghost, "x"))).toBe(
      "TOO_MANY_REQUESTS",
    );
  });
});
