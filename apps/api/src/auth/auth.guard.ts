import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { GqlContextType } from "@nestjs/graphql";
import type { Role } from "../generated/prisma/client";
import {
  ACCEPTS_PERSONAL_ACCESS_TOKEN,
  getRequest,
  IS_PUBLIC,
  ROLES,
  type AuthRequest,
  type AuthUser,
} from "./auth-context";
import { AuthService } from "./auth.service";
import { extractBearerToken } from "./bearer-token";
import { isPersonalAccessToken } from "./personal-access-token";
import { readSessionCookie } from "./session-cookie";

/**
 * Runs before every resolver and controller (registered globally in
 * AuthModule), so every endpoint requires login unless it's marked
 * @Public(). Forgetting to protect a new endpoint is therefore impossible;
 * forgetting to open one only shows up as a 401.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Method decorators win over class decorators.
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }

    const request = getRequest(context);
    const user = await this.authenticateRequest(request, context, targets);
    request.user = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES,
      targets,
    );
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException("Your role does not allow this");
    }
    return true;
  }

  /**
   * Finds the token and checks it. Two places, in this order
   * (docs/adr/0003-auth-for-browser-clients.md):
   *
   * 1. The Authorization header, for every endpoint. When it is there, it is
   *    the only thing looked at: a bad header is not rescued by a cookie, so
   *    a client always gets the answer for the token it sent.
   * 2. Without a header, the session cookie, on GraphQL only. `/mcp` keeps
   *    needing the header, so a browser can't drive the MCP tools with its
   *    cookie. The cookie only ever holds a login JWT, so it is checked as
   *    one and never as a personal access token.
   */
  private async authenticateRequest(
    request: AuthRequest,
    context: ExecutionContext,
    targets: Parameters<Reflector["getAllAndOverride"]>[1],
  ) {
    let user: AuthUser | null;
    if (request.headers.authorization !== undefined) {
      const token = extractBearerToken(request.headers.authorization);
      if (!token) throw new UnauthorizedException("Log in to use this");
      user = await this.authenticate(token, targets);
    } else {
      const isGraphql = context.getType<GqlContextType>() === "graphql";
      const token = isGraphql
        ? readSessionCookie(request.headers.cookie)
        : null;
      if (!token) throw new UnauthorizedException("Log in to use this");
      user = await this.authService.authenticate(token);
    }
    if (!user) {
      throw new UnauthorizedException(
        "Your session is invalid or has expired; log in again",
      );
    }
    return user;
  }

  /**
   * A personal access token is recognised by its prefix (a JWT starts with
   * `eyJ`), so the two kinds never get mixed up. It is refused outright on
   * endpoints without @AcceptPersonalAccessToken(), before any lookup.
   */
  private async authenticate(
    token: string,
    targets: Parameters<Reflector["getAllAndOverride"]>[1],
  ) {
    if (!isPersonalAccessToken(token)) {
      return this.authService.authenticate(token);
    }
    const accepted = this.reflector.getAllAndOverride<boolean>(
      ACCEPTS_PERSONAL_ACCESS_TOKEN,
      targets,
    );
    if (!accepted) {
      throw new UnauthorizedException(
        "Personal access tokens only work for the MCP endpoint",
      );
    }
    return this.authService.authenticatePersonalAccessToken(token);
  }
}
