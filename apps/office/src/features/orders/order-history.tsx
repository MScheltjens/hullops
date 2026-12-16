import type { ResultOf } from "@hullops/graphql";
import { useFormatter, useTranslations } from "use-intl";
import type { ORDER_DETAIL } from "./order-detail-query";

type History = NonNullable<ResultOf<typeof ORDER_DETAIL>["order"]>["history"];

/**
 * The order's status updates, oldest first as the API sends them.
 *
 * Photos are plain `<img>`, not a framework image component: their URLs are
 * signed and expire after a few minutes, so there is nothing to optimise or
 * cache.
 */
export function OrderHistory({ history }: { history: History }) {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <section aria-labelledby="history-heading">
      <h2 id="history-heading" className="text-lg font-semibold">
        {t("orderDetail.history")}
      </h2>
      {history.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          {t("orderDetail.noHistory")}
        </p>
      ) : (
        <ol className="mt-3 flex flex-col gap-4">
          {history.map((update) => (
            <li key={update.id} className="rounded-md border border-line p-3">
              <p className="text-sm">
                <span className="font-medium">
                  {t(`enums.orderStatus.${update.status}`)}
                </span>{" "}
                <span className="text-ink-muted">
                  {t("orderDetail.byOn", {
                    name: update.author.name,
                    date: format.dateTime(new Date(update.createdAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  })}
                </span>
              </p>
              {update.note && <p className="mt-2">{update.note}</p>}
              {update.photos.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {update.photos.map((photo) => (
                    <li key={photo.id}>
                      <a href={photo.url} target="_blank" rel="noreferrer">
                        <img
                          src={photo.url}
                          alt={t("orderDetail.photoAlt")}
                          loading="lazy"
                          className="h-24 w-24 rounded-md border border-line object-cover"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
