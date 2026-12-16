import { UnauthorizedException } from "@nestjs/common";
import {
  LoginRateLimiter,
  TooManyRequestsException,
  type LoginRateLimits,
} from "./login-rate-limiter";

const MINUTE = 60_000;

/** A limiter on a clock the test moves by hand. */
function setup(overrides: Partial<LoginRateLimits> = {}) {
  let now = 1_000_000;
  const limiter = new LoginRateLimiter(
    {
      windowMs: 15 * MINUTE,
      maxAttemptsPerIp: 5,
      maxFailuresPerEmail: 3,
      maxKeys: 100,
      ...overrides,
    },
    () => now,
  );
  const wait = (ms: number) => void (now += ms);
  return { limiter, wait };
}

const succeed = () => Promise.resolve("token");
const fail = () => Promise.reject(new UnauthorizedException("nope"));

/** Runs an attempt and returns what happened, so a test reads as a story. */
async function attempt(
  limiter: LoginRateLimiter,
  who: { ip?: string; email?: string },
  outcome: () => Promise<string> = fail,
) {
  try {
    return await limiter.guard(
      who.ip ?? "1.1.1.1",
      who.email ?? "lena@hullops.example",
      outcome,
    );
  } catch (error) {
    if (error instanceof TooManyRequestsException) return "refused";
    if (error instanceof UnauthorizedException) return "wrong";
    throw error;
  }
}

describe("LoginRateLimiter", () => {
  describe("per email: failed attempts", () => {
    it("refuses the attempt after the limit of failures, even a correct one", async () => {
      const { limiter } = setup();
      for (let i = 0; i < 3; i++) {
        expect(await attempt(limiter, {})).toBe("wrong");
      }
      expect(await attempt(limiter, {}, succeed)).toBe("refused");
    });

    it("lets the same email in again once the window has passed", async () => {
      const { limiter, wait } = setup();
      for (let i = 0; i < 3; i++) await attempt(limiter, {});
      expect(await attempt(limiter, {}, succeed)).toBe("refused");

      wait(15 * MINUTE + 1);
      expect(await attempt(limiter, {}, succeed)).toBe("token");
    });

    it("doesn't count successful logins", async () => {
      // The IP limit out of the way, so only the email's is under test.
      const { limiter } = setup({ maxAttemptsPerIp: 100 });
      for (let i = 0; i < 10; i++) {
        expect(await attempt(limiter, {}, succeed)).toBe("token");
      }
    });

    it("forgets earlier failures after a successful login", async () => {
      const { limiter } = setup({ maxAttemptsPerIp: 100 });
      await attempt(limiter, {});
      await attempt(limiter, {});
      await attempt(limiter, {}, succeed);
      // Two more failures would have been the fourth and fifth in a row.
      expect(await attempt(limiter, {})).toBe("wrong");
      expect(await attempt(limiter, {})).toBe("wrong");
      expect(await attempt(limiter, {}, succeed)).toBe("token");
    });

    it("counts per email, whatever its case or surrounding spaces", async () => {
      const { limiter } = setup();
      await attempt(limiter, { email: "Lena@hullops.example" });
      await attempt(limiter, { email: " lena@hullops.example " });
      await attempt(limiter, { email: "LENA@HULLOPS.EXAMPLE" });
      expect(await attempt(limiter, { email: "lena@hullops.example" })).toBe(
        "refused",
      );
    });

    it("leaves other emails alone", async () => {
      const { limiter } = setup();
      for (let i = 0; i < 3; i++) await attempt(limiter, {});
      expect(
        await attempt(limiter, { email: "ben@hullops.example" }, succeed),
      ).toBe("token");
    });

    it("rethrows what the login threw, so the client sees the same error", async () => {
      const { limiter } = setup();
      await expect(
        limiter.guard("1.1.1.1", "lena@hullops.example", fail),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("doesn't count an error that isn't a failed login (a database error)", async () => {
      const { limiter } = setup();
      for (let i = 0; i < 5; i++) {
        await expect(
          // Other IPs, so only the email's count is under test.
          limiter.guard(`9.9.9.${i}`, "lena@hullops.example", () =>
            Promise.reject(new Error("database is down")),
          ),
        ).rejects.toThrow("database is down");
      }
      expect(await attempt(limiter, {}, succeed)).toBe("token");
    });
  });

  describe("per IP: every attempt", () => {
    it("refuses after the limit, whoever tries", async () => {
      const { limiter } = setup();
      for (let i = 0; i < 5; i++) {
        expect(
          await attempt(
            limiter,
            { email: `user${i}@hullops.example` },
            succeed,
          ),
        ).toBe("token");
      }
      expect(
        await attempt(limiter, { email: "other@hullops.example" }, succeed),
      ).toBe("refused");
    });

    it("leaves other IPs alone", async () => {
      const { limiter } = setup();
      for (let i = 0; i < 5; i++) await attempt(limiter, {}, succeed);
      expect(await attempt(limiter, { ip: "2.2.2.2" }, succeed)).toBe("token");
    });

    it("opens again after the window", async () => {
      const { limiter, wait } = setup();
      for (let i = 0; i < 5; i++) await attempt(limiter, {}, succeed);
      expect(await attempt(limiter, {}, succeed)).toBe("refused");
      wait(15 * MINUTE + 1);
      expect(await attempt(limiter, {}, succeed)).toBe("token");
    });

    it("doesn't extend the window by refusing", async () => {
      const { limiter, wait } = setup();
      for (let i = 0; i < 5; i++) await attempt(limiter, {}, succeed);
      wait(10 * MINUTE);
      expect(await attempt(limiter, {}, succeed)).toBe("refused");
      // 15 minutes after the first attempt, not after the refused one.
      wait(5 * MINUTE + 1);
      expect(await attempt(limiter, {}, succeed)).toBe("token");
    });

    it("refuses before the login runs, so a refused attempt costs no hashing", async () => {
      const { limiter } = setup();
      for (let i = 0; i < 5; i++) await attempt(limiter, {}, succeed);
      const login = jest.fn(succeed);
      await attempt(limiter, {}, login);
      expect(login).not.toHaveBeenCalled();
    });
  });

  describe("memory", () => {
    it("keeps at most maxKeys entries, dropping the oldest", async () => {
      const { limiter } = setup({ maxKeys: 10, maxFailuresPerEmail: 1 });
      // A stream of made-up emails, each failing once.
      for (let i = 0; i < 50; i++) {
        await attempt(limiter, {
          ip: `10.0.0.${i}`,
          email: `nobody${i}@hullops.example`,
        });
      }
      expect(limiter.size()).toBeLessThanOrEqual(20);
      // The newest is still remembered, the first is forgotten.
      expect(
        await attempt(
          limiter,
          { ip: "10.0.1.1", email: "nobody49@hullops.example" },
          succeed,
        ),
      ).toBe("refused");
      expect(
        await attempt(
          limiter,
          { ip: "10.0.1.2", email: "nobody0@hullops.example" },
          succeed,
        ),
      ).toBe("token");
    });

    it("drops expired entries first", async () => {
      const { limiter, wait } = setup({ maxKeys: 10 });
      for (let i = 0; i < 10; i++) {
        await attempt(limiter, { ip: `10.0.0.${i}` }, succeed);
      }
      wait(15 * MINUTE + 1);
      await attempt(limiter, { ip: "10.0.9.9" }, succeed);
      expect(limiter.size()).toBeLessThanOrEqual(2);
    });
  });
});
