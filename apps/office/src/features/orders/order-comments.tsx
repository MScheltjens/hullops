import { ORDER_LIMITS, type ResultOf } from "@hullops/graphql";
import { Alert } from "@hullops/ui/alert";
import { Button } from "@hullops/ui/button";
import { TextField, inputClass } from "@hullops/ui/text-field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, type FormEvent } from "react";
import { useFormatter, useTranslations } from "use-intl";
import { request } from "@/shared/api/api";
import { ApiError } from "@/shared/api/api-error";
import {
  ADD_ORDER_COMMENT,
  orderDetailQuery,
  type ORDER_DETAIL,
} from "./order-detail-query";

type Comments = NonNullable<ResultOf<typeof ORDER_DETAIL>["order"]>["comments"];

/** A text field's value. FormData.get also returns File for file inputs. */
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Information from the shipyard that has no field of its own, with a form to
 * add more. After a save the order is fetched again, so the new comment
 * comes from the API with its author and date.
 */
export function OrderComments({
  orderId,
  comments,
}: {
  orderId: string;
  comments: Comments;
}) {
  const t = useTranslations("orderDetail");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);

  const add = useMutation({
    mutationFn: (input: { text: string; source?: string }) =>
      request(ADD_ORDER_COMMENT, { input: { orderId, ...input } }),
    onSuccess: async () => {
      formRef.current?.reset();
      await queryClient.invalidateQueries({
        queryKey: orderDetailQuery(orderId).queryKey,
      });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const commentText = text(form, "text");
    if (commentText === "") return;
    add.mutate({
      text: commentText,
      source: text(form, "source") || undefined,
    });
  }

  // By code, never by the API's message. NOT_FOUND: the order went out of
  // sight meanwhile.
  const failure = add.error
    ? add.error instanceof ApiError && add.error.code === "NOT_FOUND"
      ? t("comments.notFound")
      : add.error instanceof ApiError && add.error.code === "BAD_REQUEST"
        ? t("comments.invalid")
        : t("comments.failed")
    : null;

  return (
    <section aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-lg font-semibold">
        {t("comments.title")}
      </h2>
      {comments.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{t("comments.none")}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {comments.map((comment) => (
            <li key={comment.id} className="rounded-md border border-line p-3">
              <p className="whitespace-pre-line">{comment.text}</p>
              <p className="mt-2 text-sm text-ink-muted">
                {t("byOn", {
                  name: comment.author.name,
                  date: format.dateTime(new Date(comment.createdAt), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                })}
                {comment.source && ` · ${comment.source}`}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="mt-4 flex flex-col gap-3"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="comment-text" className="text-sm font-medium">
            {t("comments.text")}
          </label>
          <textarea
            id="comment-text"
            name="text"
            required
            rows={3}
            maxLength={ORDER_LIMITS.comment}
            className={inputClass()}
          />
        </div>
        <TextField
          id="comment-source"
          name="source"
          maxLength={ORDER_LIMITS.commentSource}
          label={t("comments.source")}
          hint={t("comments.sourceHint")}
        />
        {failure && <Alert>{failure}</Alert>}
        <div>
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? t("comments.adding") : t("comments.add")}
          </Button>
        </div>
      </form>
    </section>
  );
}
