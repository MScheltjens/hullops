import { Alert } from "@hullops/ui/alert";
import { Button } from "@hullops/ui/button";
import { TextField } from "@hullops/ui/text-field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslations } from "use-intl";
import { request } from "@/shared/api/api";
import { ApiError } from "@/shared/api/api-error";
import { meQuery, safeNextPath, START_SESSION } from "./session";

/**
 * Which message a failed login shows. By code, never by the API's message:
 * - UNAUTHENTICATED: wrong email or password (the API doesn't say which).
 * - BAD_REQUEST: the input broke a rule, e.g. not an email address. To the
 *   user that is the same mistake.
 * - TOO_MANY_REQUESTS: too many attempts from this address or for this
 *   email. Not a mistake in the credentials, so it says to wait.
 * - Anything else: the API couldn't be reached or failed.
 */
function errorKey(
  error: Error,
): "invalid" | "tooManyAttempts" | "unavailable" {
  const code = error instanceof ApiError ? error.code : "UNKNOWN";
  if (code === "UNAUTHENTICATED" || code === "BAD_REQUEST") return "invalid";
  if (code === "TOO_MANY_REQUESTS") return "tooManyAttempts";
  return "unavailable";
}

/** A text field's value. FormData.get also returns File for file inputs. */
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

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
    <main className="mx-auto max-w-sm px-6 py-16">
      <p className="font-semibold text-accent">{t("app.name")}</p>
      <h1 className="mt-1 text-2xl font-semibold">{t("login.title")}</h1>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <TextField
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          label={t("login.email")}
        />
        <TextField
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          label={t("login.password")}
        />

        {login.error && <Alert>{t(`login.${errorKey(login.error)}`)}</Alert>}

        <Button type="submit" disabled={login.isPending}>
          {login.isPending ? t("login.submitting") : t("login.submit")}
        </Button>
      </form>
    </main>
  );
}
