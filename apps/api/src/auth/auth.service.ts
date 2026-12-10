import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { Env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "./auth-context";
import { hashPassword, verifyPassword } from "./password";
import { hashPersonalAccessToken } from "./personal-access-token";

/** How often a token's `lastUsedAt` is written at most. */
const LAST_USED_WRITE_INTERVAL_MS = 60_000;

interface TokenPayload {
  /** The user's id ("subject" in JWT terms). */
  sub: string;
}

@Injectable()
export class AuthService {
  /**
   * Compared against when the email doesn't exist, so a failed login takes
   * as long for an unknown email as for a wrong password. Otherwise the
   * response time would reveal which email addresses have an account.
   */
  private readonly dummyHash = hashPassword("no-user-has-this-password");

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      // The only query that needs the hash (see PrismaService).
      omit: { passwordHash: false },
    });
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? (await this.dummyHash),
    );
    // A deactivated user gets the same answer as a wrong password: the
    // response doesn't reveal that the account exists.
    if (!user || !user.active || !passwordMatches) {
      // One message for all cases, for the same reason as dummyHash.
      throw new UnauthorizedException("Invalid email or password");
    }

    const payload: TokenPayload = { sub: user.id };
    const hours = this.config.get("JWT_EXPIRES_IN_HOURS", { infer: true });
    const { passwordHash: _hash, ...safeUser } = user;
    return {
      accessToken: await this.jwt.signAsync(payload),
      expiresAt: new Date(Date.now() + hours * 3_600_000),
      user: safeUser,
    };
  }

  /**
   * Returns the user a token belongs to, or null if the token is invalid,
   * expired, or the user no longer exists or has been deactivated.
   *
   * The user is loaded on every request (one indexed query) rather than
   * trusted from the token, so a deleted user or a changed role takes effect
   * immediately instead of when the token expires.
   */
  async authenticate(token: string): Promise<AuthUser | null> {
    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      return null;
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    // A deactivated user's tokens stop working at once, not when they expire.
    return user?.active ? user : null;
  }

  /**
   * Returns the user a personal access token belongs to, or null if no such
   * token exists or its user has been deactivated. Records when the token
   * was last used, so the settings page can show stale tokens.
   *
   * Only the guard calls this, and only for endpoints marked
   * @AcceptPersonalAccessToken() (i.e. /mcp).
   */
  async authenticatePersonalAccessToken(
    token: string,
  ): Promise<AuthUser | null> {
    // The database only knows the hash, so that is what we look up by.
    const accessToken = await this.prisma.personalAccessToken.findUnique({
      where: { tokenHash: hashPersonalAccessToken(token) },
      include: { user: true },
    });
    // Revoking deletes the row, so a revoked token simply isn't found. The
    // active check makes deactivating a user cut off their tokens at once.
    if (!accessToken?.user.active) return null;

    // An AI client can send many calls in a burst, so write at most about
    // once a minute. updateMany, not update: a token revoked between the
    // lookup and here is a no-op instead of an error (that's a 401 next time).
    const now = new Date();
    const lastUsed = accessToken.lastUsedAt?.getTime() ?? 0;
    if (now.getTime() - lastUsed >= LAST_USED_WRITE_INTERVAL_MS) {
      await this.prisma.personalAccessToken.updateMany({
        where: { id: accessToken.id },
        data: { lastUsedAt: now },
      });
    }
    return accessToken.user;
  }
}
