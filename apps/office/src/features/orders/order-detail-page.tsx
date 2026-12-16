import type { ResultOf } from "@hullops/graphql";
import { Alert } from "@hullops/ui/alert";
import { Button } from "@hullops/ui/button";
import { Skeleton } from "@hullops/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { NotFoundPage } from "@/shared/ui/not-found-page";
import { OrderComments } from "./order-comments";
import { orderDetailQuery, type ORDER_DETAIL } from "./order-detail-query";
import { OrderHistory } from "./order-history";
import { ORDERS_PATH } from "./orders-path";

type Order = NonNullable<ResultOf<typeof ORDER_DETAIL>["order"]>;

/**
 * One order: its details, team, status history with photos and comments.
 *
 * The API answers `null` both for an unknown order and for one the user may
 * not see, so both show the same "not found" screen.
 */
export function OrderDetailPage() {
  const t = useTranslations("orderDetail");
  const { orderId = "" } = useParams();
  const detail = useQuery(orderDetailQuery(orderId));

  if (detail.isPending) {
    return <OrderDetailSkeleton />;
  }
  if (detail.isError) {
    return (
      <Alert>
        {t("loadFailed")}{" "}
        <Button variant="secondary" onClick={() => void detail.refetch()}>
          {t("retry")}
        </Button>
      </Alert>
    );
  }
  if (detail.data.order === null) return <NotFoundPage />;

  const order = detail.data.order;
  return (
    <>
      <Link to={ORDERS_PATH} className="text-sm text-accent hover:underline">
        ← {t("back")}
      </Link>
      <Header order={order} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-8">
          <Facts order={order} />
          <OrderHistory history={order.history} />
          <OrderComments orderId={order.id} comments={order.comments} />
        </div>
        <Team team={order.team} />
      </div>
    </>
  );
}

/**
 * The page's layout without its content: back link, title, the facts, the
 * history and the team column, so nothing jumps when the order arrives.
 */
function OrderDetailSkeleton() {
  const t = useTranslations("orderDetail");
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-8 w-2/3" />
      <Skeleton className="mt-2 h-5 w-1/2" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-8">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

function Header({ order }: { order: Order }) {
  const t = useTranslations();
  return (
    <header className="mt-2">
      <h1 className="text-2xl font-semibold">{order.title}</h1>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-ink-muted">
        <span>{order.vessel.name}</span>
        <span aria-hidden>·</span>
        <span>{t(`enums.serviceType.${order.serviceType}`)}</span>
        <span aria-hidden>·</span>
        <span>{t(`enums.orderStatus.${order.status}`)}</span>
        {order.overdue && (
          <span className="rounded-md bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">
            {t("orders.overdue")}
          </span>
        )}
      </p>
      {order.description && <p className="mt-3">{order.description}</p>}
    </header>
  );
}

type Fact = { label: string; value: string };

/** The order's own fields plus the ones of its service type. */
function Facts({ order }: { order: Order }) {
  const t = useTranslations();
  const format = useFormatter();
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium" });

  const facts: Fact[] = [
    { label: t("orderDetail.shipyard"), value: order.shipyard },
    { label: t("orderDetail.berth"), value: order.berth ?? "" },
    {
      label: t("orderDetail.areaSqm"),
      value: order.areaSqm === null ? "" : `${order.areaSqm} m²`,
    },
    { label: t("orderDetail.startDate"), value: date(order.startDate) },
    { label: t("orderDetail.dueDate"), value: date(order.dueDate) },
  ];

  const cleaning = order.cleaningDetails;
  if (cleaning) {
    facts.push(
      { label: t("orderDetail.cleaning.method"), value: cleaning.method },
      { label: t("orderDetail.cleaning.surface"), value: cleaning.surface },
    );
  }
  const protection = order.protectionDetails;
  if (protection) {
    facts.push(
      {
        label: t("orderDetail.protection.kind"),
        value: t(`enums.protectionKind.${protection.kind}`),
      },
      {
        label: t("orderDetail.protection.materials"),
        value: protection.materials
          .map((material) => t(`enums.material.${material}`))
          .join(", "),
      },
      {
        label: t("orderDetail.protection.layers"),
        value: protection.layers?.toString() ?? "",
      },
      {
        label: t("orderDetail.protection.protectedItem"),
        value: protection.protectedItem ?? "",
      },
      {
        label: t("orderDetail.protection.coatingProduct"),
        value: protection.coatingProduct ?? "",
      },
      {
        label: t("orderDetail.protection.targetThickness"),
        value:
          protection.targetThicknessUm === null
            ? ""
            : `${protection.targetThicknessUm} µm`,
      },
    );
  }

  return (
    <section aria-labelledby="facts-heading">
      <h2 id="facts-heading" className="text-lg font-semibold">
        {t("orderDetail.details")}
      </h2>
      <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
        {/* Empty values are left out, not shown as a dash. */}
        {facts
          .filter((fact) => fact.value !== "")
          .map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-ink-muted">{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}

function Team({ team }: { team: Order["team"] }) {
  const t = useTranslations();
  return (
    <section aria-labelledby="team-heading">
      <h2 id="team-heading" className="text-lg font-semibold">
        {t("orderDetail.team")}
      </h2>
      {team.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{t("orderDetail.noTeam")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-md border border-line text-sm">
          {team.map((member) => (
            <li key={member.id} className="flex justify-between px-3 py-2">
              <span className="font-medium">{member.name}</span>
              <span className="text-ink-muted">
                {t(`enums.role.${member.role}`)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
