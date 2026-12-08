import { describe, expect, it } from "vitest";
import { constantName, enumsSource } from "./enums-source.ts";

describe("constantName", () => {
  it("turns an enum name into a constant name", () => {
    expect(constantName("Role")).toBe("ROLE_VALUES");
    expect(constantName("OrderStatus")).toBe("ORDER_STATUS_VALUES");
    expect(constantName("ProtectionMaterial")).toBe(
      "PROTECTION_MATERIAL_VALUES",
    );
  });
});

describe("enumsSource", () => {
  const schema = /* GraphQL */ `
    type Query {
      status: OrderStatus
    }
    """
    Moves PLANNED → IN_PROGRESS → DONE
    """
    enum OrderStatus {
      DONE
      IN_PROGRESS
      PLANNED
    }
    enum Locale {
      DE
      EN
    }
  `;

  it("writes a list and a type per enum, sorted by name", () => {
    const source = enumsSource(schema);
    expect(source).toContain(
      'export const LOCALE_VALUES = ["DE", "EN"] as const;\n' +
        "export type Locale = (typeof LOCALE_VALUES)[number];",
    );
    expect(source).toContain(
      '/** Moves PLANNED → IN_PROGRESS → DONE */\nexport const ORDER_STATUS_VALUES = ["DONE", "IN_PROGRESS", "PLANNED"] as const;',
    );
    expect(source.indexOf("LOCALE_VALUES")).toBeLessThan(
      source.indexOf("ORDER_STATUS_VALUES"),
    );
  });

  it("leaves out GraphQL's own enums", () => {
    expect(enumsSource(schema)).not.toContain("__");
  });
});
