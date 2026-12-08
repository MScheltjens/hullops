import type { ReactNode } from "react";
import { cx } from "./class-names";

export type AlertTone = "danger" | "warning" | "success" | "info";

const TONES: Record<AlertTone, string> = {
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
  success: "bg-success-soft text-success",
  info: "bg-surface-muted text-ink",
};

/**
 * A message in a coloured box. Problems (danger, warning) are announced at
 * once by screen readers (`role="alert"`); good news and information wait
 * until the reader is done (`role="status"`).
 */
export function Alert({
  tone = "danger",
  className,
  children,
}: {
  tone?: AlertTone;
  className?: string;
  children: ReactNode;
}) {
  const role = tone === "danger" || tone === "warning" ? "alert" : "status";
  return (
    <div
      role={role}
      className={cx("rounded-md px-3 py-2 text-sm", TONES[tone], className)}
    >
      {children}
    </div>
  );
}
