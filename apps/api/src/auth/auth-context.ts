import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from "@nestjs/common";
import { GqlContextType, GqlExecutionContext } from "@nestjs/graphql";
import type { Request } from "express";
import type { Role, User } from "../generated/prisma/client";

/** The logged-in user, as the API keeps it during a request. */
export type AuthUser = Omit<User, "passwordHash">;

export type AuthRequest = Request & { user?: AuthUser };

/** The HTTP request behind a REST call or a GraphQL operation. */
export function getRequest(context: ExecutionContext): AuthRequest {
  if (context.getType<GqlContextType>() === "graphql") {
    return GqlExecutionContext.create(context).getContext<{
      req: AuthRequest;
    }>().req;
  }
  return context.switchToHttp().getRequest<AuthRequest>();
}

export const IS_PUBLIC = "isPublic";
export const ROLES = "roles";
export const ACCEPTS_PERSONAL_ACCESS_TOKEN = "acceptsPersonalAccessToken";

/** Opens an endpoint to visitors who aren't logged in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Lets an endpoint accept a personal access token as well as a login JWT.
 * Only `/mcp` uses it (#41): a token pasted into an AI client's config must
 * not also open GraphQL, where it could do everything the web app can.
 */
export const AcceptPersonalAccessToken = () =>
  SetMetadata(ACCEPTS_PERSONAL_ACCESS_TOKEN, true);

/** Restricts an endpoint to users with one of these roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/**
 * The roles that see the work: orders, vessels and staffing. HR is left out
 * on purpose. It hires people and records absence, so it has no need to read
 * what the yards are being cleaned or protected.
 */
export const WORK_ROLES: Role[] = [
  "ADMIN",
  "PROJECT_LEAD",
  "TEAM_LEAD",
  "WORKER",
];

/**
 * The roles that read the weekly planning (staffing requests and the crew
 * plan): the leads who make it, and admins. Workers see where they are
 * planned through the vessels they can see, not the plan itself.
 */
export const PLANNING_ROLES: Role[] = ["ADMIN", "PROJECT_LEAD", "TEAM_LEAD"];

/**
 * Injects the logged-in user, or undefined when there is none. For field
 * resolvers whose answer depends on who is asking, and that also run under
 * a @Public() endpoint (the user returned by `login`).
 */
export const OptionalCurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined =>
    getRequest(context).user,
);

/** Injects the logged-in user into a resolver or controller method. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const user = getRequest(context).user;
    if (!user) {
      // Only reachable if a @Public() endpoint asks for the user: a bug.
      throw new Error("@CurrentUser() used on an endpoint without login");
    }
    return user;
  },
);
