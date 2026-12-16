import type { ComponentProps } from "react";
import { cx } from "./class-names";

/**
 * A grey placeholder for content that is still loading. Give it the size of
 * what it stands in for (`h-4 w-32`), so nothing jumps when the real content
 * arrives. It pulses, unless the user asked for less motion. It is hidden
 * from screen readers: the page announces loading with a `role="status"`.
 */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "animate-pulse rounded-md bg-line-subtle motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
