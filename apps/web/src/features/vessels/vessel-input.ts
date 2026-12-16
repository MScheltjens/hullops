import type { InputOf } from "@hullops/graphql";
import { readForm, type Built } from "../../shared/form-data";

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
