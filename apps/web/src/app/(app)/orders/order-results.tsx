import { graphql, type OrderStatus, type ServiceType } from "@hullops/graphql";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { apiAsUser } from "@/shared/server/dal";
import { StatusBadge } from "@/features/orders/status-badge";

const ORDERS = graphql(`
  query ($status: OrderStatus, $serviceType: ServiceType, $overdue: Boolean) {
    orders(
      status: $status
      serviceType: $serviceType
      overdue: $overdue
      take: 100
    ) {
      id
      title
      status
      serviceType
      overdue
      dueDate
      shipyard
      berth
      vessel {
        name
      }
      commentCount
      team {
        id
        name
      }
    }
  }
`);

/**
 * The orders that match the filters, as cards on a phone and a table from md
 * up. It fetches on its own, so the page wraps it in `Suspense` and shows the
 * heading and the filters while the list loads.
 */
export async function OrderResults({
  status,
  serviceType,
  overdue,
}: {
  status: OrderStatus | undefined;
  serviceType: ServiceType | undefined;
  overdue: boolean | undefined;
}) {
  const { orders } = await apiAsUser(ORDERS, { status, serviceType, overdue });

  const t = await getTranslations("orders");
  const tEnums = await getTranslations("enums");
  const format = await getFormatter();

  return (
    <>
      {orders.length === 0 ? (
        <p className="rounded-md border border-dashed border-line px-4 py-10 text-center text-ink-muted">
          {t("empty")}
        </p>
      ) : (
        <>
          {/*
        On a phone a table would need sideways scrolling, so each order is
        a card, and the whole card is one big tap target. From md up the
        table gives a better overview.
      */}
          <ul className="flex flex-col gap-3 md:hidden">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-line-subtle bg-surface p-4 active:bg-surface-muted"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-medium">{order.title}</span>
                    <StatusBadge status={order.status}>
                      {tEnums(`orderStatus.${order.status}`)}
                    </StatusBadge>
                  </div>
                  <div className="text-sm text-ink-muted">
                    {[order.vessel.name, order.shipyard, order.berth]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span>{tEnums(`serviceType.${order.serviceType}`)}</span>
                    <span className="whitespace-nowrap">
                      {t("columns.due")}{" "}
                      {format.dateTime(new Date(order.dueDate), {
                        dateStyle: "medium",
                      })}
                    </span>
                    {order.overdue && (
                      <span className="rounded bg-danger-soft px-1.5 py-0.5 text-xs font-medium text-danger">
                        {t("overdue")}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-ink">
                    {order.team.length > 0 ? (
                      order.team.map((member) => member.name).join(", ")
                    ) : (
                      <span className="text-ink-muted italic">
                        {t("noTeam")}
                      </span>
                    )}
                  </div>
                  {order.commentCount > 0 && (
                    <div className="text-xs text-accent">
                      {t("comments", { count: order.commentCount })}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border border-line-subtle md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-muted text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">
                    {t("columns.order")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t("columns.vessel")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t("columns.service")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t("columns.status")}
                  </th>
                  <th className="px-4 py-3 font-medium">{t("columns.due")}</th>
                  <th className="px-4 py-3 font-medium">{t("columns.team")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {orders.map((order) => (
                  <tr key={order.id} className="align-top">
                    <td className="px-4 py-3">
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-medium hover:underline"
                      >
                        {order.title}
                      </Link>
                      <div className="text-xs text-ink-muted">
                        {[order.shipyard, order.berth]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {order.commentCount > 0 && (
                        <div className="text-xs text-accent">
                          {t("comments", { count: order.commentCount })}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">{order.vessel.name}</td>
                    <td className="px-4 py-3">
                      {tEnums(`serviceType.${order.serviceType}`)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status}>
                        {tEnums(`orderStatus.${order.status}`)}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {format.dateTime(new Date(order.dueDate), {
                        dateStyle: "medium",
                      })}
                      {order.overdue && (
                        <span className="ml-2 rounded bg-danger-soft px-1.5 py-0.5 text-xs font-medium text-danger">
                          {t("overdue")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {order.team.length > 0 ? (
                        order.team.map((member) => member.name).join(", ")
                      ) : (
                        <span className="text-ink-muted italic">
                          {t("noTeam")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
