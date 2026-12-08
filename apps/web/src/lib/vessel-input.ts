import type { InputOf } from "@hullops/graphql";
import { readForm, type Built } from "./form-data";

/**
 * Text limits of the vessel form. Copies of the API's input
 * validation, so the browser stops a too long text before sending; #82
 * will take them from the API instead.
 * See apps/api/src/vessels/create-vessel.input.ts.
 */
export const VESSEL_FIELD_LIMITS = {
  name: 200,
  imoNumber: 7,
  vesselType: 100,
} as const;

/**
 * Turns the "add a vessel" form into the `CreateVesselInput` the API expects,
 * or names the fields that are missing. A plain function, like
 * order-input.ts. The API checks every rule (the IMO number's check digit, a
 * unique IMO number, a positive length).
 */
export function buildCreateVesselInput(
  formData: FormData,
): Built<InputOf<"CreateVesselInput">> {
  const form = readForm(formData);
  return form.done({
    name: form.required("name"),
    // Optional: an empty field must be left out, not sent as "".
    imoNumber: form.text("imoNumber"),
    vesselType: form.text("vesselType"),
    lengthM: form.number("lengthM"),
  });
}
