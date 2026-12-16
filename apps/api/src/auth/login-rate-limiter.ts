import {
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";

/**
 * 429. Nest has no class for it. The body has the same shape as Nest's own
 * exceptions (`statusCode`, `message`), which format-graphql-error.ts reads
 * to give the error its code.
 */
export class TooManyRequestsException extends HttpException {
  constructor(message: string) {
    super(
      { statusCode: HttpStatus.TOO_MANY_REQUESTS, message },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/** What the limiter allows; the app takes the numbers from the environment. */
export interface LoginRateLimits {
  /** How long a count lasts, counted from its first event. */
  windowMs: number;
  /** Attempts per IP address in one window, successful or not. */
  maxAttemptsPerIp: number;
  /** Failed attempts per email address in one window. */
  maxFailuresPerEmail: number;
  /** Entries kept per kind of key, so made-up emails can't fill the memory. */
  maxKeys: number;
}

/** Events of one key (an IP address or an email) since its window began. */
interface Counter {
  count: number;
  resetsAt: number;
}

/**
 * Limits login attempts, so nobody can guess passwords without end, and so a
 * stream of requests can't keep the server busy hashing: every attempt that
 * reaches `login` costs one scrypt run (~128 MB, on one of Node's four
 * threadpool threads).
 *
 * - **Per IP address, every attempt.** What an attempt costs doesn't depend on
 *   whether the password was right. Behind a proxy this is only the visitor's
 *   address when TRUST_PROXY is set (see DEPLOYMENT.md).
 * - **Per email address, failed attempts only.** That is what guessing looks
 *   like. A correct login clears the count, so a user who typed it wrong a
 *   few times is not held back afterwards. The price: someone who knows an
 *   email address can lock that account for one window. For a tool with a
 *   known set of users that is the better trade than unlimited guessing.
 *
 * Both are checked **before** the password is hashed, so a refused attempt
 * costs almost nothing.
 *
 * The counts live in this process's memory: they reset on a restart, and
 * with more than one API instance each instance counts for itself. Counters
 * are fixed windows that start at the first event, so a refused attempt does
 * not push the end of the window further away.
 */
export class LoginRateLimiter {
  private readonly logger = new Logger(LoginRateLimiter.name);
  private readonly byIp = new Map<string, Counter>();
  private readonly byEmail = new Map<string, Counter>();

  /** `now` is a parameter so tests can move the clock. */
  constructor(
    private readonly limits: LoginRateLimits,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * Runs one login attempt under the limits. Refuses it with a 429 when the
   * IP address or the email is over its limit; otherwise runs `attempt` and
   * records how it went. What `attempt` throws is rethrown unchanged.
   */
  async guard<T>(
    ip: string,
    email: string,
    attempt: () => Promise<T>,
  ): Promise<T> {
    const emailKey = email.trim().toLowerCase();
    this.refuseIfOver(ip, emailKey);
    this.add(this.byIp, ip);

    try {
      const result = await attempt();
      // A correct login ends a run of mistakes.
      this.byEmail.delete(emailKey);
      return result;
    } catch (error) {
      // Only a failed login counts. A database error says nothing about
      // the password, and shouldn't lock anyone out.
      if (error instanceof UnauthorizedException) {
        this.add(this.byEmail, emailKey);
      }
      throw error;
    }
  }

  /** How many entries are held, for tests. */
  size(): number {
    return this.byIp.size + this.byEmail.size;
  }

  private refuseIfOver(ip: string, emailKey: string): void {
    const now = this.now();
    const ipCount = this.current(this.byIp, ip, now);
    const failures = this.current(this.byEmail, emailKey, now);
    const reason =
      ipCount >= this.limits.maxAttemptsPerIp
        ? "ip"
        : failures >= this.limits.maxFailuresPerEmail
          ? "email"
          : null;
    if (reason) {
      // The address, never the email: logs are kept longer than they should
      // hold personal data. The address shows whether TRUST_PROXY is right
      // (everyone behind one proxy address means it is not).
      this.logger.warn(
        `Refused a login attempt: over the ${reason} limit (${ip})`,
      );
      throw new TooManyRequestsException(
        "Too many login attempts. Please try again later.",
      );
    }
  }

  /** The count of a key, 0 when it has none or its window has ended. */
  private current(
    counters: Map<string, Counter>,
    key: string,
    now: number,
  ): number {
    const counter = counters.get(key);
    if (!counter) return 0;
    if (counter.resetsAt <= now) {
      counters.delete(key);
      return 0;
    }
    return counter.count;
  }

  private add(counters: Map<string, Counter>, key: string): void {
    const now = this.now();
    if (this.current(counters, key, now) === 0) {
      counters.set(key, { count: 0, resetsAt: now + this.limits.windowMs });
      this.trim(counters, now);
    }
    // current() just made sure it exists.
    counters.get(key)!.count += 1;
  }

  /**
   * Keeps a map to `maxKeys` entries: first by dropping the ones whose
   * window has ended, then the oldest. A Map iterates in insertion order,
   * and a key is inserted when its window starts, so the first is the oldest.
   */
  private trim(counters: Map<string, Counter>, now: number): void {
    if (counters.size <= this.limits.maxKeys) return;
    for (const [key, counter] of counters) {
      if (counter.resetsAt <= now) counters.delete(key);
    }
    for (const key of counters.keys()) {
      if (counters.size <= this.limits.maxKeys) break;
      counters.delete(key);
    }
  }
}
