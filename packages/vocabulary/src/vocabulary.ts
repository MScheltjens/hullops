import type {
  OrderStatus,
  ProtectionKind,
  ProtectionMaterial,
  Role,
  ServiceType,
} from "@hullops/graphql";
import { de } from "./de";
import { en } from "./en";

/**
 * The words of the domain: a label for every value of the API's enums.
 * Shared by apps/web and apps/office, so a shipyard term is the same on the
 * worker's phone and on the project lead's screen
 * (docs/adr/0007-shared-vocabulary.md).
 *
 * Each group is a Record over the enum, so a value the API adds fails
 * `pnpm typecheck` until it has a label in every language.
 *
 * Only these labels: what an app says around them (buttons, headings,
 * messages) stays in the app's own messages.
 */
export type Vocabulary = {
  role: Record<Role, string>;
  serviceType: Record<ServiceType, string>;
  orderStatus: Record<OrderStatus, string>;
  protectionKind: Record<ProtectionKind, string>;
  material: Record<ProtectionMaterial, string>;
};

/** The languages HullOps is translated into, as the apps name them. */
export type VocabularyLocale = "en" | "de";

/**
 * Merged into each app's messages as the `enums` namespace:
 *
 *   t("enums.orderStatus.IN_PROGRESS")
 */
export const VOCABULARY = { en, de } as const satisfies Record<
  VocabularyLocale,
  Vocabulary
>;
