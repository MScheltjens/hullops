"use client";

import { ACCESS_TOKEN_LIMITS } from "@hullops/graphql";
import { useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";
import { claudeCodeCommand } from "@/lib/access-token-input";
import { createAccessToken, type CreateAccessTokenState } from "./actions";

const inputClass =
  "min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-base font-normal text-zinc-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

/**
 * Creates a token and shows it once. The token only lives in this
 * component's state: after a reload it's gone, as the hint says, and the
 * list shows only its last four characters.
 */
export function CreateTokenForm({ mcpUrl }: { mcpUrl: string }) {
  const t = useTranslations("accessTokens");
  const [state, formAction, pending] = useActionState<
    CreateAccessTokenState,
    FormData
  >(createAccessToken, {});

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <form action={formAction} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          {t("name")}
          <input
            name="name"
            required
            maxLength={ACCESS_TOKEN_LIMITS.name}
            placeholder={t("namePlaceholder")}
            className={inputClass}
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 self-start rounded-md bg-sky-700 px-4 font-medium text-white hover:bg-sky-800 disabled:opacity-60 sm:self-end"
        >
          {pending ? t("creating") : t("create")}
        </button>
      </form>

      {state.error && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {t(`errors.${state.error}`)}
        </p>
      )}

      {state.created && (
        <section
          aria-labelledby="new-token-heading"
          className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950"
        >
          <h3 id="new-token-heading" className="font-semibold">
            {t("createdTitle", { name: state.created.name })}
          </h3>
          <p className="text-sm">{t("createdHint")}</p>
          <CopyField label={t("token")} value={state.created.token} />
          <CopyField
            label={t("claudeCode")}
            value={claudeCodeCommand(mcpUrl, state.created.token)}
          />
        </section>
      )}
    </div>
  );
}

/**
 * A read-only field with a copy button. The field also works on its own:
 * tapping it selects everything, for browsers that refuse the clipboard
 * (it needs HTTPS or localhost).
 */
function CopyField({ label, value }: { label: string; value: string }) {
  const t = useTranslations("accessTokens");
  const [copied, setCopied] = useState(false);
  const id = useId();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  // The label points at the input only. Wrapping the button in it too
  // would make screen readers read the field as "Token Copy".
  return (
    <div className="flex flex-col gap-1 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          readOnly
          value={value}
          onFocus={(event) => event.currentTarget.select()}
          className={`${inputClass} min-w-0 flex-1 font-mono text-sm`}
        />
        <button
          type="button"
          onClick={copy}
          // Two copy buttons on the page: the name says which one.
          aria-label={t("copyNamed", { label })}
          className="min-h-11 shrink-0 rounded-md border border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
        >
          {copied ? t("copied") : t("copy")}
        </button>
      </div>
    </div>
  );
}
