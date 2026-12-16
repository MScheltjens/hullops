import { validateEnv } from "./env";

const DATABASE_URL = "postgresql://hullops:hullops@localhost:5432/hullops";
const JWT_SECRET = "a-test-secret-that-is-long-enough-1234";
const storage = {
  S3_ENDPOINT: "http://localhost:9000",
  S3_BUCKET: "hullops-photos",
  S3_ACCESS_KEY_ID: "key-id",
  S3_SECRET_ACCESS_KEY: "secret",
};
const required = { DATABASE_URL, JWT_SECRET, ...storage };

describe("validateEnv", () => {
  it("fills in defaults for optional variables", () => {
    expect(validateEnv(required)).toEqual({
      NODE_ENV: "development",
      DATABASE_URL,
      PORT: 4000,
      JWT_SECRET,
      JWT_EXPIRES_IN_HOURS: 8,
      CORS_ORIGINS: ["http://localhost:3000"],
      TRUST_PROXY: 0,
      LOGIN_WINDOW_SECONDS: 900,
      LOGIN_IP_LIMIT: 60,
      LOGIN_EMAIL_FAILURE_LIMIT: 5,
      ...storage,
      S3_REGION: "auto",
    });
  });

  it("converts PORT to a number and splits CORS_ORIGINS", () => {
    const env = validateEnv({
      ...required,
      PORT: "8080",
      CORS_ORIGINS: "https://hullops.app, https://admin.hullops.app",
    });
    expect(env.PORT).toBe(8080);
    expect(env.CORS_ORIGINS).toEqual([
      "https://hullops.app",
      "https://admin.hullops.app",
    ]);
  });

  it("reads TRUST_PROXY and the login limits as numbers, and refuses nonsense", () => {
    const env = validateEnv({
      ...required,
      TRUST_PROXY: "2",
      LOGIN_IP_LIMIT: "10",
    });
    expect(env.TRUST_PROXY).toBe(2);
    expect(env.LOGIN_IP_LIMIT).toBe(10);
    expect(() => validateEnv({ ...required, TRUST_PROXY: "-1" })).toThrow(
      /TRUST_PROXY/,
    );
    expect(() => validateEnv({ ...required, LOGIN_IP_LIMIT: "0" })).toThrow(
      /LOGIN_IP_LIMIT/,
    );
  });

  it("fails with a message naming a missing DATABASE_URL", () => {
    expect(() => validateEnv({ ...required, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rejects a non-Postgres DATABASE_URL", () => {
    expect(() =>
      validateEnv({ ...required, DATABASE_URL: "mysql://localhost/x" }),
    ).toThrow(/postgresql:\/\//);
  });

  it("rejects an invalid PORT", () => {
    expect(() => validateEnv({ ...required, PORT: "abc" })).toThrow(/PORT/);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => validateEnv({ ...required, NODE_ENV: "staging" })).toThrow(
      /NODE_ENV/,
    );
  });

  it("requires a JWT secret of at least 32 characters", () => {
    expect(() => validateEnv({ ...required, JWT_SECRET: undefined })).toThrow(
      /JWT_SECRET/,
    );
    expect(() => validateEnv({ ...required, JWT_SECRET: "too-short" })).toThrow(
      /at least 32 characters/,
    );
  });

  it("requires the object storage settings", () => {
    for (const name of Object.keys(storage)) {
      expect(() => validateEnv({ ...required, [name]: undefined })).toThrow(
        new RegExp(name),
      );
    }
  });

  it("rejects an S3_ENDPOINT that is not an http(s) URL", () => {
    expect(() =>
      validateEnv({ ...required, S3_ENDPOINT: "localhost:9000" }),
    ).toThrow(/S3_ENDPOINT/);
  });
});
