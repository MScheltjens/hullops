"use client";

import { USER_LIMITS } from "@hullops/graphql";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { SERVICE_TYPES } from "@/lib/orders/service-types";
import type { Role } from "@/lib/users/user-roles";
import { resetPassword, updateUser, type ManageUserState } from "./actions";

const submitClass = `${buttonClass()} self-start`;

/** The result line under a form: an error with the API's messages, or "done". */
function Result({
  state,
  doneText,
}: {
  state: ManageUserState;
  doneText: string;
}) {
  const t = useTranslations("admin");
  if (state.error) {
    return (
      <div
        role="alert"
        className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
      >
        <p>{t(`errors.${state.error}`)}</p>
        {state.messages && (
          // The API's messages are in English: the API stays language-neutral.
          <ul className="mt-1 list-disc pl-5">
            {state.messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (state.done) {
    return (
      <p role="status" className="text-sm text-success">
        {doneText}
      </p>
    );
  }
  return null;
}

/** Name, role and service areas of one user. */
export function EditUserForm({
  userId,
  name,
  role,
  serviceTypes,
  isMe,
  roles,
}: {
  userId: string;
  name: string;
  role: Role;
  serviceTypes: string[];
  /** You can't change your own role, so the role field is left out. */
  isMe: boolean;
  /** The roles the logged-in user may give. */
  roles: readonly Role[];
}) {
  const t = useTranslations("admin");
  const tEnums = useTranslations("enums");
  const [state, formAction, pending] = useActionState<
    ManageUserState,
    FormData
  >(updateUser.bind(null, userId), {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("name")}
        <input
          name="name"
          required
          maxLength={USER_LIMITS.name}
          defaultValue={name}
          className={inputClass()}
        />
      </label>
      {isMe ? (
        <p className="text-sm text-ink-muted">{t("yourOwnRole")}</p>
      ) : (
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("role")}
          <select name="role" defaultValue={role} className={inputClass()}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {tEnums(`role.${r}`)}
              </option>
            ))}
          </select>
        </label>
      )}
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
              defaultChecked={serviceTypes.includes(type)}
            />
            {tEnums(`serviceType.${type}`)}
          </label>
        ))}
      </fieldset>
      <Result state={state} doneText={t("saved")} />
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? t("saving") : t("save")}
      </button>
    </form>
  );
}

/** Sets a new password for one user. */
export function ResetPasswordForm({ userId }: { userId: string }) {
  const t = useTranslations("admin");
  const [state, formAction, pending] = useActionState<
    ManageUserState,
    FormData
  >(resetPassword.bind(null, userId), {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("newPassword")}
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
      <Result state={state} doneText={t("passwordChanged")} />
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? t("saving") : t("setPassword")}
      </button>
    </form>
  );
}
