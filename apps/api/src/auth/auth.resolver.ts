import { ConfigService } from "@nestjs/config";
import { Args, Context, Mutation, Query, Resolver } from "@nestjs/graphql";
import type { Response } from "express";
import type { Env } from "../config/env";
import { Locale } from "../graphql/enums";
import { User } from "../users/user.model";
import { UsersService } from "../users/users.service";
import {
  CurrentUser,
  Public,
  type AuthRequest,
  type AuthUser,
} from "./auth-context";
import { LoginInput } from "./auth.inputs";
import { AuthPayload, SessionPayload } from "./auth.model";
import { AuthService } from "./auth.service";
import { LoginRateLimiter } from "./login-rate-limiter";
import { SESSION_COOKIE, sessionCookieOptions } from "./session-cookie";

/**
 * The visitor's address for the rate limit. Express works it out from the
 * connection and, up to TRUST_PROXY hops, from X-Forwarded-For.
 */
function clientAddress(req: AuthRequest): string {
  return req.ip ?? "unknown";
}

/** What a GraphQL resolver gets as its context (see app.module.ts). */
type HttpContext = { req: AuthRequest; res: Response };

@Resolver()
export class AuthResolver {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly config: ConfigService<Env, true>,
    private readonly rateLimiter: LoginRateLimiter,
  ) {}

  private get isProduction() {
    return this.config.get("NODE_ENV", { infer: true }) === "production";
  }

  @Public()
  @Mutation(() => AuthPayload)
  async login(
    @Args("input") input: LoginInput,
    @Context() context: { req: AuthRequest },
  ) {
    const payload = await this.rateLimiter.guard(
      clientAddress(context.req),
      input.email,
      () => this.authService.login(input.email, input.password),
    );
    // From here on the request is by this user, so the fields of the
    // returned user (such as email, see UsersResolver) answer as for them.
    context.req.user = payload.user;
    return payload;
  }

  /**
   * Login for browser apps without a server of their own (the office app;
   * docs/adr/0003-auth-for-browser-clients.md). Checks the password exactly
   * like `login`, but puts the token in an httpOnly cookie and leaves it out
   * of the answer, so it never reaches the browser's JavaScript.
   */
  @Public()
  @Mutation(() => SessionPayload, {
    description:
      "Log in with a cookie session (browser apps). The token goes into an httpOnly cookie, not into the answer.",
  })
  async startSession(
    @Args("input") input: LoginInput,
    @Context() context: HttpContext,
  ): Promise<SessionPayload> {
    const { accessToken, expiresAt, user } = await this.rateLimiter.guard(
      clientAddress(context.req),
      input.email,
      () => this.authService.login(input.email, input.password),
    );
    context.res.cookie(SESSION_COOKIE, accessToken, {
      ...sessionCookieOptions(this.isProduction),
      // Gone from the browser when the token inside expires.
      expires: expiresAt,
    });
    context.req.user = user;
    return { expiresAt, user };
  }

  /**
   * Public, so logging out always works, also with a session that has
   * already expired. It only tells the browser to delete the cookie; the
   * token itself stays valid until it expires (see the ADR).
   */
  @Public()
  @Mutation(() => Boolean, {
    description: "Log out of a cookie session: deletes the session cookie",
  })
  endSession(@Context() context: HttpContext): boolean {
    context.res.clearCookie(
      SESSION_COOKIE,
      sessionCookieOptions(this.isProduction),
    );
    return true;
  }

  @Query(() => User, { description: "The logged-in user" })
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Mutation(() => User, {
    description: "Language for text the server sends you, such as emails",
  })
  setMyLocale(
    @CurrentUser() user: AuthUser,
    @Args("locale", { type: () => Locale }) locale: Locale,
  ) {
    return this.usersService.setLocale(user.id, locale);
  }
}
