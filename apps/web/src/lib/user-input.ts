import {
  ROLE_VALUES,
  SERVICE_TYPE_VALUES,
  type InputOf,
} from "@hullops/graphql";
import { readForm, type Built } from "./form-data";

/**
 * Turns the user-management forms into the inputs the API expects. A
 * plain function, like order-input.ts. The API checks every rule (valid
 * email, password length, unique email); only the field limits below are
 * repeated, for the browser's own checks.
 */

/**
 * Text limits of the user forms. Copies of the API's input
 * validation, so the browser stops a too long text before sending; #82
 * will take them from the API instead.
 * See apps/api/src/users/user.inputs.ts and MIN_PASSWORD_LENGTH.
 */
export const USER_FIELD_LIMITS = {
  name: 100,
  email: 254,
  passwordMin: 8,
  passwordMax: 200,
} as const;

export const USER_ROLES = ["PROJECT_LEAD", "WORKER", "ADMIN"] as const;

export function buildCreateUserInput(
  formData: FormData,
): Built<InputOf<"CreateUserInput">> {
  const form = readForm(formData);
  return form.done({
    name: form.required("name"),
    email: form.required("email"),
    // Not trimmed: spaces inside or around a password may be intended, and
    // the API hashes exactly what it gets. Too short (or empty) is the API's
    // call, so it reports the length rule.
    password: String(formData.get("password") ?? ""),
    role: form.requiredOneOf("role", ROLE_VALUES),
    serviceTypes: form.allOf("serviceTypes", SERVICE_TYPE_VALUES),
  });
}

/**
 * The edit form. Your own row has no role field (you can't change your own
 * role), so `role` is then simply left out and the API keeps the current one.
 */
export function buildUpdateUserInput(
  userId: string,
  formData: FormData,
): Built<InputOf<"UpdateUserInput">> {
  const form = readForm(formData);
  return form.done({
    userId,
    name: form.text("name"),
    role: form.oneOf("role", ROLE_VALUES),
    // Unchecking every area must clear them, so an empty list is sent.
    serviceTypes: form.allOf("serviceTypes", SERVICE_TYPE_VALUES),
  });
}

/** The reset-password form. The password is sent exactly as typed. */
export function buildResetPasswordInput(
  userId: string,
  formData: FormData,
): InputOf<"ResetPasswordInput"> {
  return { userId, password: String(formData.get("password") ?? "") };
}
