"use server";

import { graphql } from "@hullops/graphql";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { localeFromAcceptLanguage } from "@/shared/i18n/locales";
import { clientIpFrom } from "@/shared/client-ip";
import { demoCredentials, isDemoMode } from "@/features/session/demo-login";
import { ApiError, graphqlRequest } from "@/shared/server/api";
import { saveSession } from "@/shared/server/session";

export interface LoginState {
  error?: "invalid" | "unavailable" | "tooManyAttempts";
  /** Echoed back so the email field keeps its value after an error. */
  email?: string;
}

const LOGIN = graphql(`
  mutation ($input: LoginInput!) {
    login(input: $input) {
      accessToken
      expiresAt
    }
  }
`);

const SET_LOCALE = graphql(`
  mutation ($locale: Locale!) {
    setMyLocale(locale: $locale) {
      locale
    }
  }
`);

/**
 * Logs in and saves the session. Returns what went wrong, or nothing when it
 * worked. With a `locale`, also saves that as the user's language.
 */
async function signIn(
  email: string,
  password: string,
  locale?: "EN" | "DE",
): Promise<LoginState["error"]> {
  try {
    // The API counts login attempts per visitor, so it has to be told who
    // this one is: from here it only sees this server.
    const clientIp = clientIpFrom((await headers()).get("x-forwarded-for"));
    const { login } = await graphqlRequest(
      LOGIN,
      { input: { email, password } },
      undefined,
      { clientIp },
    );
    if (locale) {
      await graphqlRequest(SET_LOCALE, { locale }, login.accessToken);
    }
    await saveSession(login.accessToken, new Date(login.expiresAt));
  } catch (error) {
    // Wrong credentials (or an empty or malformed email, which the API
    // rejects as BAD_REQUEST) get the same message, like the API itself.
    if (
      error instanceof ApiError &&
      ["UNAUTHENTICATED", "BAD_REQUEST"].includes(error.code)
    ) {
      return "invalid";
    }
    // Too many attempts from this visitor, or for this email: not a mistake
    // in the credentials, so not "invalid".
    if (error instanceof ApiError && error.code === "TOO_MANY_REQUESTS") {
      return "tooManyAttempts";
    }
    // The API is down or answered something unexpected.
    console.error("Login failed", error);
    return "unavailable";
  }
}

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const error = await signIn(email, password);
  if (error) return { error, email };

  // Outside signIn's try: redirect() works by throwing, which its catch would
  // otherwise swallow.
  // The home page sends each role to its own start page.
  redirect("/");
}

/**
 * One-tap login as a seeded demo user. Server Actions can be called directly,
 * so this checks demo mode itself instead of relying on the buttons being
 * hidden.
 *
 * Most demo users have German set, so the visitor's browser language is saved
 * on the user: someone reading English shouldn't land in a German app.
 */
export async function demoLogin(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const credentials = isDemoMode(process.env.DEMO_MODE)
    ? demoCredentials(String(formData.get("role") ?? ""))
    : undefined;
  if (!credentials) return { error: "invalid" };

  const language = localeFromAcceptLanguage(
    (await headers()).get("accept-language"),
  );
  const error = await signIn(
    credentials.email,
    credentials.password,
    language === "de" ? "DE" : "EN",
  );
  if (error) return { error };

  redirect("/");
}
