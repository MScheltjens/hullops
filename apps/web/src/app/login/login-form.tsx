"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { login, type LoginState } from "./actions";

export function LoginForm() {
  const t = useTranslations("login");
  // The form posts to the login Server Action. While it runs, `pending` is
  // true; afterwards `state` holds any error it returned.
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("email")}
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("password")}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass()}
        />
      </label>

      {state.error && (
        <p
          role="alert"
          className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {t(state.error)}
        </p>
      )}

      <button type="submit" disabled={pending} className={buttonClass()}>
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
