import { PHOTO_LIMITS } from "@hullops/graphql";

/**
 * Rules for photos on a status update, checked in the browser before
 * anything is uploaded, so a worker on a slow yard network doesn't wait for
 * an upload the API would refuse anyway. The limits are the API's own
 * (PHOTO_LIMITS from @hullops/graphql), and so are the rules
 * (validatePhotoUploads in apps/api/src/orders/order-rules.ts).
 */

/** Long side of a photo after resizing: sharp on a phone, a fraction of the bytes. */
export const RESIZED_LONG_SIDE = 2000;

export type PhotoProblem = "wrongType" | "tooLarge" | "empty";

/** What's wrong with one file, or null when it may be uploaded. */
export function photoProblem(file: {
  type: string;
  size: number;
}): PhotoProblem | null {
  if (!(PHOTO_LIMITS.types as readonly string[]).includes(file.type)) {
    return "wrongType";
  }
  if (file.size <= 0) return "empty";
  if (file.size > PHOTO_LIMITS.bytes) return "tooLarge";
  return null;
}

/**
 * The size to scale a photo down to, keeping its proportions, so that its
 * long side is at most `maxLongSide`. Smaller photos keep their size: making
 * them bigger adds bytes, not detail.
 */
export function fitWithin(
  width: number,
  height: number,
  maxLongSide: number,
): { width: number; height: number } {
  const longSide = Math.max(width, height);
  if (longSide <= maxLongSide) return { width, height };
  const scale = maxLongSide / longSide;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}
