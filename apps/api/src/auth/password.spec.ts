import { hashPassword, scryptCost, verifyPassword } from "./password";

describe("password hashing", () => {
  let hash: string;

  beforeAll(async () => {
    hash = await hashPassword("correct horse battery staple");
  });

  it("stores the algorithm, parameters, salt and hash", () => {
    // Jest runs with NODE_ENV=test, so N is the lower test cost here.
    expect(hash).toMatch(
      /^scrypt\$1024\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/,
    );
  });

  // The one test that pays the full production cost on purpose (~128 MB,
  // most of a second; more when every workspace's tests run at once), so it
  // gets more than Jest's 5 s. Everything else hashes at the test cost.
  it("accepts a hash made with the production cost", async () => {
    // Made once with N=2^17, r=8, p=1, as production stores them.
    const productionHash =
      "scrypt$131072$8$1$YjeTi3xIzDNC29E3BzyBpw==$0Tnk45sDcNVVM67go6IbDBXDH8AnMB0fJYy2ooC2+h+w6xGalPeKRbsLPolTCsnW0t7R4rTFl2Dk/TpmDFgENg==";
    await expect(
      verifyPassword("correct horse battery staple", productionHash),
    ).resolves.toBe(true);
  }, 30_000);

  it("never stores the password itself", () => {
    expect(hash).not.toContain("correct horse");
  });

  it("accepts the right password", async () => {
    await expect(
      verifyPassword("correct horse battery staple", hash),
    ).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    await expect(
      verifyPassword("Correct horse battery staple", hash),
    ).resolves.toBe(false);
  });

  it("uses a fresh salt for every hash", async () => {
    const second = await hashPassword("correct horse battery staple");
    expect(second).not.toBe(hash);
  });

  it.each([
    "",
    "not-a-hash",
    "bcrypt$10$8$1$c2FsdA==$aGFzaA==",
    "scrypt$abc$8$1$c2FsdA==$aGFzaA==",
    "scrypt$131072$8$1$c2FsdA==$",
  ])("rejects the malformed stored hash %p", async (stored) => {
    await expect(verifyPassword("anything", stored)).resolves.toBe(false);
  });
});

describe("scryptCost", () => {
  it("is OWASP's 2^17 outside tests", () => {
    expect(scryptCost("production")).toBe(2 ** 17);
    expect(scryptCost("development")).toBe(2 ** 17);
  });

  it("is the full cost when NODE_ENV is missing or unknown", () => {
    expect(scryptCost(undefined)).toBe(2 ** 17);
    expect(scryptCost("Test")).toBe(2 ** 17);
  });

  it("is low only for exactly 'test'", () => {
    expect(scryptCost("test")).toBe(2 ** 10);
  });
});
