import type { InputOf } from "@hullops/graphql";
import { readForm, type Built } from "../../shared/form-data";

/**
 * Turns the weekly staffing form into the `SaveStaffingRequestInput` the API
 * expects, or names the fields that are missing. A plain function, like
 * order-input.ts. The API checks every rule (a Monday, named workers within
 * the total, only active workers).
 */
export function buildSaveStaffingInput(
  vesselId: string,
  weekStart: string,
  formData: FormData,
): Built<InputOf<"SaveStaffingRequestInput">> {
  const form = readForm(formData);
  return form.done({
    vesselId,
    weekStart,
    workersNeeded: form.requiredNumber("workersNeeded"),
    // Optional: filled in afterwards, for the invoice.
    workersActual: form.number("workersActual"),
    // Unchecking everyone must clear the list, so an empty list is sent.
    requestedWorkerIds: form.strings("workerIds"),
    note: form.text("note"),
  });
}
