/**
 * Limits on vessel input, used by create-vessel.input.ts. No imports, so
 * packages/graphql can compare its copy for the clients with these
 * (limits.test.ts there).
 */
export const VESSEL_LIMITS = {
  name: 200,
  /** Always exactly this long; isValidImoNumber checks the digits. */
  imoNumber: 7,
  vesselType: 100,
} as const;
