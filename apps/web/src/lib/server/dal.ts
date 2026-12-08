import type { Role } from "../user-roles";
import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { TadaDocumentNode } from "@hullops/graphql";
import { ApiError, graphqlRequest } from "./api";
import { getSessionToken } from "./session";
import { homePath, seesWork } from "../user-roles";
import type { UserLocale } from "@/i18n/locales";

/**
 * Data access layer: the one place that decides who is logged in. Pages and
 * Server Actions call these functions instead of reading the cookie
 * themselves (the pattern the Next.js authentication guide recommends).
 */

/** A user's language as the API stores it. */
export type Locale = UserLocale;

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  locale: Locale;
}

/**
 * The logged-in user, or null. The API checks the token, so an expired or
 * tampered cookie simply gives null. `cache` runs this at most once per
 * request, however many components ask.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    const { me } = await graphqlRequest<{ me: CurrentUser }>(
      "{ me { id name email role locale } }",
      {},
      token,
    );
    return me;
  } catch (error) {
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
      return null;
    }
    throw error;
  }
});

/** For pages and actions that need login: redirects to /login without one. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * For the pages about the work (orders, vessels, planning). The API refuses
 * HR there, so without this check a typed-in URL would crash into the error
 * page; this sends them to their own start page instead.
 */
export async function requireWorkUser(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!seesWork(user.role)) redirect(homePath(user.role));
  return user;
}

/**
 * Runs an API request as the logged-in user. If the session has expired in
 * the meantime, the user is sent to the login page.
 */
export async function apiAsUser<Result, Variables>(
  document: TadaDocumentNode<Result, Variables>,
  // Variables are required only when the query has a required one: if an
  // empty object would do, they may be left out.
  ...[variables]: Record<string, never> extends Variables
    ? [variables?: Variables]
    : [variables: Variables]
): Promise<Result>;
/** @deprecated A plain query string is untyped; use graphql() (#82). */
export async function apiAsUser<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T>;
export async function apiAsUser(
  document: TadaDocumentNode<unknown, unknown> | string,
  variables: unknown = {},
): Promise<unknown> {
  const token = await getSessionToken();
  if (!token) redirect("/login");
  try {
    return typeof document === "string"
      ? await graphqlRequest(
          document,
          variables as Record<string, unknown>,
          token,
        )
      : await graphqlRequest(document, variables, token);
  } catch (error) {
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
      redirect("/login");
    }
    throw error;
  }
}
