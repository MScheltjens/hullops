import type { Status } from "@/lib/orders/order-status";

export type { Status };

const STATUS_STYLES: Record<Status, string> = {
  PLANNED: "bg-surface-muted text-ink",
  IN_PROGRESS: "bg-accent-soft text-accent",
  DONE: "bg-success-soft text-success",
};

/** The colored label for an order's status, shared by the list and detail pages. */
export function StatusBadge({
  status,
  children,
}: {
  status: Status;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      {children}
    </span>
  );
}
