/**
 * Limits on personal access tokens. No imports, so packages/graphql can
 * compare its copy for the clients with these (limits.test.ts there).
 */
export const ACCESS_TOKEN_LIMITS = {
  name: 100,
  /**
   * Active tokens per user: enough for every device and assistant a person
   * realistically uses, and a ceiling on the rows one account can create.
   */
  perUser: 10,
} as const;
