/**
 * Turns the "new order" form into the `CreateOrderInput` the API expects.
 * Plain functions without Next.js or React, so they're easy to test.
 *
 * Only the form's shape is checked here (required fields, known codes; see
 * readForm). The API checks every business rule (details matching the
 * service type, start before due date) and answers with all violations at
 * once. Repeating those in the web app would only let the two drift apart.
 */

import {
  PROTECTION_KIND_VALUES,
  PROTECTION_MATERIAL_VALUES,
  SERVICE_TYPE_VALUES,
  type InputOf,
} from "@hullops/graphql";
import { readForm, type Built } from "./form-data";

/**
 * Longest text per order field. Copies of the API's input
 * validation, so the browser stops a too long text before sending; #82
 * will take them from the API instead.
 * See apps/api/src/orders/order.inputs.ts.
 */
export const ORDER_FIELD_LIMITS = {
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
} as const;

export const PROTECTION_KINDS = [
  "ENCLOSURE",
  "COVERING",
  "FLOOR",
  "COATING",
] as const;
export const PROTECTION_MATERIALS = [
  "OSB_STANDARD",
  "OSB_FIRE_RESISTANT",
  "PROPLEX_3MM",
  "PROPLEX_HD",
  "GLASS_FIBER_FABRIC",
] as const;

/**
 * A date field (`<input type="date">` gives "2026-10-05") as a timestamp.
 * It's noon UTC: a date has no time of day, and noon keeps the same calendar
 * day in every timezone from UTC-12 to UTC+12 when the order is displayed.
 * Midnight would show as the previous day west of Greenwich.
 */
function date(value: string): string {
  return value && `${value}T12:00:00.000Z`;
}

export function buildCreateOrderInput(
  formData: FormData,
): Built<InputOf<"CreateOrderInput">> {
  const form = readForm(formData);
  const serviceType = form.requiredOneOf("serviceType", SERVICE_TYPE_VALUES);
  return form.done({
    title: form.required("title"),
    description: form.text("description"),
    serviceType,
    shipyard: form.required("shipyard"),
    berth: form.text("berth"),
    areaSqm: form.number("areaSqm"),
    startDate: date(form.required("startDate")),
    dueDate: date(form.required("dueDate")),
    vesselId: form.required("vesselId"),
    // Only the details that belong to the chosen service type are sent. The
    // form hides the other fields, but a stale value must never reach the
    // API, which rejects details that don't match the service type.
    cleaning:
      serviceType === "CLEANING"
        ? { method: form.required("method"), surface: form.required("surface") }
        : undefined,
    protection:
      serviceType === "PROTECTION" ? protectionDetails(form) : undefined,
  });
}

function protectionDetails(
  form: ReturnType<typeof readForm>,
): InputOf<"ProtectionDetailsInput"> {
  const kind = form.requiredOneOf("kind", PROTECTION_KIND_VALUES);
  return {
    kind,
    protectedItem: form.text("protectedItem"),
    materials: form.allOf("materials", PROTECTION_MATERIAL_VALUES),
    // Coating fields apply to coatings only.
    ...(kind === "COATING"
      ? {
          coatingProduct: form.text("coatingProduct"),
          layers: form.number("layers"),
          targetThicknessUm: form.number("targetThicknessUm"),
        }
      : {}),
  };
}

/**
 * The submitted values as plain data, so the form can refill itself after an
 * error: React empties a form once its action has run.
 */
export function echoValues(
  formData: FormData,
): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const name of new Set(formData.keys())) {
    // Skip React's internal "$ACTION_…" fields.
    if (name.startsWith("$ACTION_")) continue;
    const all = formData.getAll(name).filter((v) => typeof v === "string");
    values[name] = name === "materials" ? all : (all[0] ?? "");
  }
  return values;
}
