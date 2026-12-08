import type { InputOf } from "@hullops/graphql";
import { readForm, type Built } from "./form-data";

/**
 * Limits of the staffing form. Copies of the API's input
 * validation, so the browser stops a too long text before sending; #82
 * will take them from the API instead.
 * See apps/api/src/staffing/staffing.inputs.ts.
 */
export const STAFFING_FIELD_LIMITS = {
  maxWorkers: 500,
  note: 2000,
} as const;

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
