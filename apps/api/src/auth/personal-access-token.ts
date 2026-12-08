import { createHash, randomBytes } from "node:crypto";

/** Every personal access token starts with this, so the guard can tell it from a JWT. */
export const PERSONAL_ACCESS_TOKEN_PREFIX = "hop_";

export function isPersonalAccessToken(token: string): boolean {
  return token.startsWith(PERSONAL_ACCESS_TOKEN_PREFIX);
}

/**
 * The fingerprint stored in the database instead of the token.
 *
 * SHA-256, not scrypt as for passwords: scrypt is slow on purpose, so that
 * guessing a weak password costs an attacker years. A token is 32 random
 * bytes that nobody can guess, so a fast hash is just as safe. Being fast
 * and always giving the same output also lets the guard find the token with
 * one lookup on the unique `tokenHash` column.
 */
export function hashPersonalAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** 256 bits: far beyond what anyone can guess. */
const TOKEN_BYTES = 32;

/**
 * A new token plus what the database keeps of it. The caller shows `token`
 * to the user once and stores only `tokenHash` and `lastFour`.
 *
 * base64url instead of base64, because base64's `+`, `/` and `=` cause
 * trouble in headers, URLs and shell commands that the token gets pasted into.
 */
export function generatePersonalAccessToken() {
  const token =
    PERSONAL_ACCESS_TOKEN_PREFIX +
    randomBytes(TOKEN_BYTES).toString("base64url");
  return {
    token,
    tokenHash: hashPersonalAccessToken(token),
    lastFour: token.slice(-4),
  };
}
