"use client";

import { VESSEL_LIMITS } from "@hullops/graphql";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { createVessel, type CreateVesselState } from "./actions";

export function CreateVesselForm() {
  const t = useTranslations("vessels");
  const [state, formAction, pending] = useActionState<
    CreateVesselState,
    FormData
  >(createVessel, {});

  // After an error React empties the form, so the fields refill themselves
  // from the values the action sent back.
  const value = (name: string) => {
    const v = state.values?.[name];
    return typeof v === "string" ? v : undefined;
  };

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("name")}
        <input
          name="name"
          required
          maxLength={VESSEL_LIMITS.name}
          defaultValue={value("name")}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("imoNumber")}
        <input
          name="imoNumber"
          inputMode="numeric"
          maxLength={VESSEL_LIMITS.imoNumber}
          defaultValue={value("imoNumber")}
          className={inputClass()}
        />
        <span className="text-xs font-normal text-ink-muted">
          {t("imoHint")}
        </span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("vesselType")}
        <input
          name="vesselType"
          maxLength={VESSEL_LIMITS.vesselType}
          defaultValue={value("vesselType")}
          className={inputClass()}
        />
        <span className="text-xs font-normal text-ink-muted">
          {t("vesselTypeHint")}
        </span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("lengthM")}
        <input
          name="lengthM"
          type="number"
          min={0}
          step="any"
          defaultValue={value("lengthM")}
          className={inputClass()}
        />
      </label>

      {state.error && (
        <div
          role="alert"
          className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          <p>{t(`errors.${state.error}`)}</p>
          {state.messages && (
            // The API's messages are in English: the API stays
            // language-neutral, so they're shown as they come.
            <ul className="mt-1 list-disc pl-5">
              {state.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass()} self-start`}
      >
        {pending ? t("creating") : t("create")}
      </button>
    </form>
  );
}
