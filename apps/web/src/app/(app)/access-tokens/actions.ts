"use server";

import { graphql } from "@hullops/graphql";
import { revalidatePath } from "next/cache";
import { ApiError } from "@/shared/server/api";
import { apiAsUser, requireUser } from "@/shared/server/dal";

export interface CreateAccessTokenState {
  error?: "invalid" | "tooMany" | "unavailable";
  /**
   * The new token, shown once. It goes to the browser on purpose: the user
   * has to copy it into their AI client. (The session token, by contrast,
   * never leaves the server.)
   */
  created?: { name: string; token: string };
}

const CREATE_ACCESS_TOKEN = graphql(`
  mutation ($input: CreatePersonalAccessTokenInput!) {
    createAccessToken(input: $input) {
      token
      accessToken {
        name
      }
    }
  }
`);

const REVOKE_ACCESS_TOKEN = graphql(`
  mutation ($id: ID!) {
    revokeAccessToken(id: $id)
  }
`);

export async function createAccessToken(
  _previous: CreateAccessTokenState,
  formData: FormData,
): Promise<CreateAccessTokenState> {
  // A Server Action is a public endpoint, so check the login here too.
  await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "invalid" };

  try {
    const { createAccessToken } = await apiAsUser(CREATE_ACCESS_TOKEN, {
      input: { name },
    });
    revalidatePath("/access-tokens");
    return {
      created: {
        name: createAccessToken.accessToken.name,
        token: createAccessToken.token,
      },
    };
  } catch (error) {
    if (error instanceof ApiError) {
      // The API's limit of 10 tokens per user (ACCESS_TOKEN_LIMITS.perUser).
      if (error.code === "BAD_REQUEST" && /at most/.test(error.message)) {
        return { error: "tooMany" };
      }
      if (error.code === "BAD_REQUEST" || error.code === "BAD_USER_INPUT") {
        return { error: "invalid" };
      }
    }
    console.error("Creating an access token failed", error);
    return { error: "unavailable" };
  }
}

/**
 * Revokes one of the user's tokens. Bound in the page:
 * `revokeAccessToken.bind(null, token.id)`. The API only deletes the user's
 * own tokens, so a forged id does nothing.
 */
export async function revokeAccessToken(id: string) {
  await requireUser();
  await apiAsUser(REVOKE_ACCESS_TOKEN, { id });
  revalidatePath("/access-tokens");
}
