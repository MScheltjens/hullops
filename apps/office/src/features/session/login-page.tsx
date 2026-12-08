import { graphql } from "@hullops/graphql";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { request } from "@/shared/api/api";
import { ApiError } from "@/shared/api/api-error";
import { meQuery, safeNextPath } from "./session";

/**
 * Asks for the same fields as `ME`, so the answer can go straight into the
 * cache as `me` and the session loader needs no second request.
 */
const START_SESSION = graphql(`
  mutation StartSession($input: LoginInput!) {
    startSession(input: $input) {
      user {
        id
        name
        role
        locale
      }
    }
  }
`);

/**
 * Which message a failed login shows. By code, never by the API's message:
 * - UNAUTHENTICATED: wrong email or password (the API doesn't say which).
 * - BAD_REQUEST: the input broke a rule, e.g. not an email address. To the
 *   user that is the same mistake.
 * - Anything else: the API couldn't be reached or failed.
 */
function errorKey(error: Error): "invalid" | "unavailable" {
  const code = error instanceof ApiError ? error.code : "UNKNOWN";
  return code === "UNAUTHENTICATED" || code === "BAD_REQUEST"
    ? "invalid"
    : "unavailable";
}

/** A text field's value. FormData.get also returns File for file inputs. */
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

const inputClass =
  "min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-base font-normal focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 focus:outline-none";

export function LoginPage() {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const login = useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      request(START_SESSION, { input }),
    onSuccess: ({ startSession }) => {
      // Whoever used the app before on this computer may have been someone
      // else: start from an empty cache, holding only the new user.
      queryClient.clear();
      queryClient.setQueryData(meQuery.queryKey, { me: startSession.user });
      // replace: "back" after logging in shouldn't return to the form.
      void navigate(safeNextPath(searchParams.get("next")), { replace: true });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate({
      email: text(form, "email"),
      password: text(form, "password"),
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-sm px-6 py-16">
        <p className="font-semibold text-sky-700">{t("app.name")}</p>
        <h1 className="mt-1 text-2xl font-semibold">{t("login.title")}</h1>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("login.email")}
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("login.password")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={inputClass}
            />
          </label>

          {login.error && (
            <p
              role="alert"
              className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {t(`login.${errorKey(login.error)}`)}
            </p>
          )}

          <button
            type="submit"
            disabled={login.isPending}
            className="min-h-11 rounded-md bg-sky-700 px-4 font-medium text-white hover:bg-sky-800 disabled:opacity-60"
          >
            {login.isPending ? t("login.submitting") : t("login.submit")}
          </button>
        </form>
      </main>
    </div>
  );
}
