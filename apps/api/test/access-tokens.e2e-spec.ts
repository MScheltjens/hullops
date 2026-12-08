import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { configureApp } from "./../src/app.setup";
import { hashPersonalAccessToken } from "./../src/auth/personal-access-token";
import { PrismaService } from "./../src/prisma/prisma.service";
import { createUserAndLogin, graphql, runId } from "./auth-helpers";

/**
 * Creating, listing and revoking personal access tokens over GraphQL (#41).
 * That the tokens open /mcp is tested in mcp.e2e-spec.ts.
 */
describe("Personal access tokens (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const run = runId();
  const ownerId = `e2e-${run}-pat-owner`;
  const otherId = `e2e-${run}-pat-other`;
  let ownerJwt: string;
  let otherJwt: string;

  const CREATE = `
    mutation ($input: CreatePersonalAccessTokenInput!) {
      createAccessToken(input: $input) {
        token
        accessToken { id name lastFour createdAt lastUsedAt }
      }
    }`;
  const LIST = "{ myAccessTokens { id name lastFour } }";
  const REVOKE = "mutation ($id: ID!) { revokeAccessToken(id: $id) }";

  const create = (jwt: string, name: string) =>
    graphql(app, jwt)(CREATE, { input: { name } });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    ownerJwt = await createUserAndLogin(app, {
      id: ownerId,
      role: "WORKER",
      serviceTypes: ["CLEANING"],
    });
    otherJwt = await createUserAndLogin(app, {
      id: otherId,
      role: "PROJECT_LEAD",
      serviceTypes: ["CLEANING"],
    });
  });

  afterAll(async () => {
    // Tokens go with their users (onDelete: Cascade).
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
    await app.close();
  });

  it("shows the token once and stores only its hash", async () => {
    const response = await create(ownerJwt, "Claude on my laptop");
    const { token, accessToken } = response.body.data.createAccessToken;

    expect(token).toMatch(/^hop_/);
    expect(accessToken).toMatchObject({
      name: "Claude on my laptop",
      lastFour: token.slice(-4),
      lastUsedAt: null,
    });
    const stored = await prisma.personalAccessToken.findUniqueOrThrow({
      where: { id: accessToken.id },
    });
    expect(stored.tokenHash).toBe(hashPersonalAccessToken(token));
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it("lists only your own tokens, without the token itself", async () => {
    await create(otherJwt, "Not yours");
    const response = await graphql(app, ownerJwt)(LIST);
    const names = response.body.data.myAccessTokens.map(
      (t: { name: string }) => t.name,
    );
    expect(names).toContain("Claude on my laptop");
    expect(names).not.toContain("Not yours");
  });

  it("does not accept a personal access token on GraphQL", async () => {
    const { token } = (await create(ownerJwt, "Try GraphQL")).body.data
      .createAccessToken;
    const response = await graphql(app, token)(LIST);
    expect(response.body.data).toBeNull();
    expect(response.body.errors[0].message).toMatch(/only work for the MCP/);
  });

  it("revokes your own token", async () => {
    const { accessToken } = (await create(ownerJwt, "Revoke me")).body.data
      .createAccessToken;
    const response = await graphql(app, ownerJwt)(REVOKE, {
      id: accessToken.id,
    });
    expect(response.body.data.revokeAccessToken).toBe(accessToken.id);
    await expect(
      prisma.personalAccessToken.findUnique({ where: { id: accessToken.id } }),
    ).resolves.toBeNull();
  });

  it("cannot revoke someone else's token, and the answer doesn't say it exists", async () => {
    const { accessToken } = (await create(otherJwt, "Keep me")).body.data
      .createAccessToken;
    const theirs = await graphql(app, ownerJwt)(REVOKE, { id: accessToken.id });
    const unknown = await graphql(app, ownerJwt)(REVOKE, { id: "no-such-id" });

    expect(theirs.body.errors[0].extensions.code).toBe(
      unknown.body.errors[0].extensions.code,
    );
    await expect(
      prisma.personalAccessToken.findUnique({ where: { id: accessToken.id } }),
    ).resolves.not.toBeNull();
  });

  it("refuses an empty name", async () => {
    const response = await create(ownerJwt, "   ");
    expect(response.body.errors[0].extensions.code).toBe("BAD_REQUEST");
  });
});
