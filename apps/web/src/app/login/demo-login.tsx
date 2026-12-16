"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import type { Role } from "@/lib/users/user-roles";
import { demoLogin, type LoginState } from "./actions";

/**
 * One button per role, for people trying the public demo. Only shown with
 * DEMO_MODE on (see page.tsx). The roles come in as a prop because the module
 * that lists them also holds the login details, which must stay on the server.
 */
export function DemoLogin({ roles }: { roles: readonly Role[] }) {
  const t = useTranslations("login");
  const roleLabels = useTranslations("enums.role");
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    demoLogin,
    {},
  );

  return (
    <section className="mb-8 rounded-lg border border-accent/30 bg-accent-soft p-4">
      <h2 className="text-lg font-medium">{t("demoTitle")}</h2>
      <p className="mt-1 mb-4 text-sm text-ink-muted">{t("demoHint")}</p>
      <form action={formAction} className="grid grid-cols-2 gap-2">
        {roles.map((role, index) => (
          <button
            key={role}
            type="submit"
            name="role"
            value={role}
            disabled={pending}
            className={`min-h-11 rounded-md px-3 text-sm font-medium disabled:opacity-60 ${
              index === 0
                ? "col-span-2 bg-accent text-on-accent hover:bg-accent-hover"
                : "border border-line bg-surface text-ink hover:bg-surface-muted"
            }`}
          >
            {roleLabels(role)}
          </button>
        ))}
      </form>
      {state.error && (
        <p
          role="alert"
          className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {t(state.error)}
        </p>
      )}
    </section>
  );
}
