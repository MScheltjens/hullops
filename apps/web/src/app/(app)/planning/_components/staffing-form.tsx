"use client";

import { STAFFING_LIMITS } from "@hullops/graphql";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { saveRequest, type SaveRequestState } from "../actions";

export interface StaffingDefaults {
  workersNeeded: number | null;
  workersActual: number | null;
  note: string;
  workerIds: string[];
}

/**
 * What the vessel's team lead asks for, for one vessel and one week. It starts
 * from the week before, so keeping the same crew is the default and only
 * changes need typing.
 */
export function StaffingForm({
  vesselId,
  weekStart,
  workers,
  defaults,
  prefilled,
}: {
  vesselId: string;
  weekStart: string;
  workers: { id: string; name: string }[];
  defaults: StaffingDefaults;
  /** The defaults come from last week, not from a saved request. */
  prefilled: boolean;
}) {
  const t = useTranslations("planning");
  const [state, formAction, pending] = useActionState<
    SaveRequestState,
    FormData
  >(saveRequest.bind(null, vesselId, weekStart), {});
  const chosen = new Set(defaults.workerIds);

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      {prefilled && (
        <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
          {t("prefilled")}
        </p>
      )}

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("workersNeeded")}
        <input
          name="workersNeeded"
          type="number"
          inputMode="numeric"
          required
          min={0}
          max={STAFFING_LIMITS.maxWorkers}
          step={1}
          defaultValue={defaults.workersNeeded ?? undefined}
          className={inputClass()}
        />
      </label>

      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium">{t("byName")}</legend>
        <p className="mb-1 text-xs text-ink-muted">{t("byNameHint")}</p>
        {workers.map((worker) => (
          <label
            key={worker.id}
            className="flex min-h-11 items-center gap-3 text-sm"
          >
            <input
              className="size-5"
              type="checkbox"
              name="workerIds"
              value={worker.id}
              defaultChecked={chosen.has(worker.id)}
            />
            {worker.name}
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("note")}
        <textarea
          name="note"
          rows={2}
          maxLength={STAFFING_LIMITS.note}
          defaultValue={defaults.note}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("workersActual")}
        <input
          name="workersActual"
          type="number"
          inputMode="numeric"
          min={0}
          max={STAFFING_LIMITS.maxWorkers}
          step={1}
          defaultValue={defaults.workersActual ?? undefined}
          className={inputClass()}
        />
        <span className="text-xs font-normal text-ink-muted">
          {t("workersActualHint")}
        </span>
      </label>

      {state.error && (
        <div
          role="alert"
          className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          <p>{t(`errors.${state.error}`)}</p>
          {state.messages && (
            // The API's messages are in English: the API stays language-neutral.
            <ul className="mt-1 list-disc pl-5">
              {state.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {state.done && (
        <p role="status" className="text-sm text-success">
          {t("saved")}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass()} self-start`}
      >
        {pending ? t("saving") : t("save")}
      </button>
    </form>
  );
}
