"use client";

import { ORDER_LIMITS } from "@hullops/graphql";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClass } from "@hullops/ui/button";
import { inputClass } from "@hullops/ui/text-field";
import { addComment, type AddCommentState } from "../actions";

export function CommentForm({ orderId }: { orderId: string }) {
  const t = useTranslations("comments");
  const [state, formAction, pending] = useActionState<
    AddCommentState,
    FormData
  >(addComment.bind(null, orderId), {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("text")}
        <textarea
          name="text"
          required
          rows={4}
          maxLength={ORDER_LIMITS.comment}
          defaultValue={state.text}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("source")}
        <input
          name="source"
          maxLength={ORDER_LIMITS.commentSource}
          defaultValue={state.source}
          className={inputClass()}
        />
        <span className="text-xs font-normal text-ink-muted">
          {t("sourceHint")}
        </span>
      </label>

      {state.error && (
        <p
          role="alert"
          className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {t(`errors.${state.error}`)}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass()} self-start`}
      >
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
