import { inDisplayOrder, type ServiceType } from "@hullops/graphql";

export type { ServiceType };

/**
 * The two kinds of work, in the order the filters and forms show them: an
 * order has one, and a user can work in one or both. The codes are the
 * API's ServiceType enum; the labels are translations.
 */
export const SERVICE_TYPES = inDisplayOrder<ServiceType>()([
  "CLEANING",
  "PROTECTION",
]);
