/**
 * Limits on order input, used by the validation in order.inputs.ts and
 * order-rules.ts. No imports, so packages/graphql can compare its copy for
 * the clients with these (limits.test.ts there).
 */

/** Longest text per field, in characters, and the largest page. */
export const ORDER_LIMITS = {
  title: 200,
  description: 2000,
  shipyard: 100,
  berth: 100,
  method: 100,
  surface: 100,
  protectedItem: 200,
  coatingProduct: 100,
  statusNote: 2000,
  comment: 4000,
  commentSource: 200,
  pageSize: 100,
} as const;

/** Photos on one status update. */
export const PHOTO_LIMITS = {
  perUpdate: 5,
  bytes: 10 * 1024 * 1024, // 10 MB
  mimeType: 100,
  /**
   * What phones and cameras produce. iPhones save HEIC, but browsers report
   * it as either image/heic or image/heif depending on the device, so both
   * count.
   */
  types: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'],
} as const;
