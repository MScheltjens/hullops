import {
  ORDER_STATUS_VALUES,
  PROTECTION_KIND_VALUES,
  PROTECTION_MATERIAL_VALUES,
  ROLE_VALUES,
  SERVICE_TYPE_VALUES,
} from "@hullops/graphql";
import { describe, expect, it } from "vitest";
import { VOCABULARY } from "./vocabulary";

// The types already require a label for every enum value; these tests catch
// what types can't: an empty label, or one copied over untranslated.
const GROUPS = {
  role: ROLE_VALUES,
  serviceType: SERVICE_TYPE_VALUES,
  orderStatus: ORDER_STATUS_VALUES,
  protectionKind: PROTECTION_KIND_VALUES,
  material: PROTECTION_MATERIAL_VALUES,
} as const;

describe("VOCABULARY", () => {
  it.each(Object.keys(VOCABULARY) as (keyof typeof VOCABULARY)[])(
    "has a filled-in label for every enum value in %s",
    (locale) => {
      for (const [group, values] of Object.entries(GROUPS)) {
        const labels: Record<string, string> =
          VOCABULARY[locale][group as keyof typeof GROUPS];
        for (const value of values) {
          expect(
            labels[value]?.trim(),
            `${locale}.${group}.${value}`,
          ).toBeTruthy();
        }
      }
    },
  );

  it("translates the shipyard terms into German", () => {
    // Product names (Proplex, OSB) and "Administrator" are the same in both
    // languages; these must not be.
    expect(VOCABULARY.de.material.GLASS_FIBER_FABRIC).toContain(
      "Schweißschutzdecke",
    );
    expect(VOCABULARY.de.protectionKind).not.toEqual(
      VOCABULARY.en.protectionKind,
    );
    expect(VOCABULARY.de.orderStatus).not.toEqual(VOCABULARY.en.orderStatus);
  });

  it("names one German word per role", () => {
    expect(VOCABULARY.de.role.PROJECT_LEAD).toBe("Projektleitung");
    expect(VOCABULARY.de.role.WORKER).toBe("Fachkraft");
  });
});
