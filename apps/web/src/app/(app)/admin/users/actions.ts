"use server";

import { graphql } from "@hullops/graphql";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/shared/server/api";
import { apiAsUser, requireUser } from "@/shared/server/dal";
import { echoValues } from "@/features/orders/order-input";
import {
  buildCreateUserInput,
  buildResetPasswordInput,
  buildUpdateUserInput,
} from "@/features/users/user-input";
import { canManageUsers } from "@/shared/user-roles";

export interface CreateUserState {
  error?: "forbidden" | "conflict" | "invalid" | "unavailable";
  /** What the API found wrong, one message per rule (in English). */
  messages?: string[];
  /** The submitted values, so the form keeps them after an error. */
  values?: Record<string, string | string[]>;
}

const CREATE_USER = graphql(`
  mutation ($input: CreateUserInput!) {
    createUser(input: $input) {
      id
    }
  }
`);

export async function createUser(
  _previous: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  // A Server Action is a public endpoint: check the role here, even though
  // the page already hides the form. (The API checks it again.)
  const user = await requireUser();
  if (!canManageUsers(user.role)) return { error: "forbidden" };

  // Never send a password back to the browser, not even to refill the form.
  const values = echoValues(formData);
  delete values.password;
  const built = buildCreateUserInput(formData);
  if (built.invalid) return { error: "invalid", values };
  try {
    await apiAsUser(CREATE_USER, { input: built.input });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "FORBIDDEN") return { error: "forbidden", values };
      if (error.code === "CONFLICT") return { error: "conflict", values };
      // Missing required fields: GraphQL rejects those before the API's own
      // validation runs, and its message is for developers.
      if (error.code === "BAD_USER_INPUT") {
        return { error: "invalid", values };
      }
      if (error.code === "BAD_REQUEST") {
        return {
          error: "invalid",
          messages:
            error.validationErrors.length > 0
              ? error.validationErrors
              : [error.message],
          values,
        };
      }
    }
    console.error("Creating a user failed", error);
    return { error: "unavailable", values };
  }

  revalidatePath("/admin/users");
  return {};
}

const SET_ACTIVE = graphql(`
  mutation ($userId: ID!, $active: Boolean!) {
    setUserActive(userId: $userId, active: $active) {
      id
    }
  }
`);

/** Bound in the page: `setActive.bind(null, user.id, !user.active)`. */
export async function setActive(userId: string, active: boolean) {
  const user = await requireUser();
  if (!canManageUsers(user.role)) return;
  await apiAsUser(SET_ACTIVE, { userId, active });
  revalidatePath("/admin/users");
}

/** What the edit and reset forms report back. */
export interface ManageUserState {
  error?: "forbidden" | "invalid" | "unavailable";
  messages?: string[];
  /** The change went through; the form shows a short confirmation. */
  done?: boolean;
}

const UPDATE_USER = graphql(`
  mutation ($input: UpdateUserInput!) {
    updateUser(input: $input) {
      id
    }
  }
`);
const RESET_PASSWORD = graphql(`
  mutation ($input: ResetPasswordInput!) {
    resetUserPassword(input: $input) {
      id
    }
  }
`);

/**
 * Runs one of the manage mutations (`send`) and turns the API's errors into
 * form state. Shared by the edit and the reset-password actions.
 */
async function runManage(
  send: () => Promise<unknown>,
): Promise<ManageUserState> {
  const user = await requireUser();
  if (!canManageUsers(user.role)) return { error: "forbidden" };
  try {
    await send();
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "FORBIDDEN") return { error: "forbidden" };
      if (error.code === "BAD_REQUEST" || error.code === "BAD_USER_INPUT") {
        return {
          error: "invalid",
          messages:
            error.code === "BAD_REQUEST" && error.validationErrors.length > 0
              ? error.validationErrors
              : undefined,
        };
      }
    }
    console.error("Managing a user failed", error);
    return { error: "unavailable" };
  }
  revalidatePath("/admin/users");
  return { done: true };
}

/** Bound in the page: `updateUser.bind(null, user.id)`. */
export async function updateUser(
  userId: string,
  _previous: ManageUserState,
  formData: FormData,
): Promise<ManageUserState> {
  const built = buildUpdateUserInput(userId, formData);
  if (built.invalid) return { error: "invalid" };
  return runManage(() => apiAsUser(UPDATE_USER, { input: built.input }));
}

/** Bound in the page: `resetPassword.bind(null, user.id)`. */
export async function resetPassword(
  userId: string,
  _previous: ManageUserState,
  formData: FormData,
): Promise<ManageUserState> {
  const input = buildResetPasswordInput(userId, formData);
  return runManage(() => apiAsUser(RESET_PASSWORD, { input }));
}
