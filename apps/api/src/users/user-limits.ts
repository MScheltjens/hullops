/**
 * Limits on user input and login, used by user.inputs.ts and auth.model.ts.
 * No imports, so packages/graphql can compare its copy for the clients with
 * these (limits.test.ts there).
 */
export const USER_LIMITS = {
  name: 100,
  // The longest address the email standards allow.
  email: 254,
  /** Admin-set passwords must be at least this long. */
  passwordMin: 8,
  passwordMax: 200,
} as const;
