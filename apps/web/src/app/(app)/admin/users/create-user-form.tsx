"use client";

import { USER_LIMITS } from "@hullops/graphql";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { SERVICE_TYPES } from "@/lib/orders/service-types";
import type { Role } from "@/lib/users/user-roles";
import { createUser, type CreateUserState } from "./actions";

/** `roles`: the roles the logged-in user may create (HR gets fewer than admins). */
export function CreateUserForm({ roles }: { roles: readonly Role[] }) {
  const t = useTranslations("admin");
  const tEnums = useTranslations("enums");
  const [state, formAction, pending] = useActionState<
    CreateUserState,
    FormData
  >(createUser, {});

  // After an error React empties the form, so the fields refill themselves
  // from the values the action sent back (never the password).
  const value = (name: string) => {
    const v = state.values?.[name];
    return typeof v === "string" ? v : undefined;
  };
  const chosenAreas = new Set(state.values?.serviceTypes ?? []);

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("name")}
        <input
          name="name"
          required
          maxLength={USER_LIMITS.name}
          defaultValue={value("name")}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("email")}
        <input
          name="email"
          type="email"
          required
          maxLength={USER_LIMITS.email}
          autoComplete="off"
          defaultValue={value("email")}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("password")}
        <input
          name="password"
          type="password"
          required
          minLength={USER_LIMITS.passwordMin}
          maxLength={USER_LIMITS.passwordMax}
          autoComplete="new-password"
          className={inputClass()}
        />
        <span className="text-xs font-normal text-ink-muted">
          {t("passwordHint")}
        </span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("role")}
        <select
          name="role"
          defaultValue={value("role") ?? "WORKER"}
          className={inputClass()}
        >
          {roles.map((role) => (
            <option key={role} value={role}>
              {tEnums(`role.${role}`)}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">
          {t("serviceAreas")}
        </legend>
        {SERVICE_TYPES.map((type) => (
          <label
            key={type}
            className="flex min-h-11 items-center gap-3 text-sm"
          >
            <input
              className="size-5"
              type="checkbox"
              name="serviceTypes"
              value={type}
              defaultChecked={chosenAreas.has(type)}
            />
            {tEnums(`serviceType.${type}`)}
          </label>
        ))}
      </fieldset>

      {state.error && (
        <div
          role="alert"
          className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          <p>{t(`errors.${state.error}`)}</p>
          {state.messages && (
            // The API's messages are in English: the API stays
            // language-neutral, so they're shown as they come.
            <ul className="mt-1 list-disc pl-5">
              {state.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass()} self-start`}
      >
        {pending ? t("creating") : t("create")}
      </button>
    </form>
  );
}
