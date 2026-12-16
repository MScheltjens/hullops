import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";

type BoardColumnProps = {
  /** The id dnd-kit reports in `onDragEnd`: a vessel id or UNPLANNED_ID. */
  id: string;
  title: string;
  count: number;
  children: ReactNode;
};

/** A column of the board: where cards can be dropped. */
export function BoardColumn({ id, title, count, children }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={`flex w-60 shrink-0 flex-col rounded-md border p-3 ${isOver ? "border-accent bg-accent-soft" : "border-line bg-surface-muted"}`}
    >
      <h2 className="flex items-baseline justify-between text-sm font-semibold">
        {title}
        <span className="font-normal text-ink-muted">{count}</span>
      </h2>
      <ul className="mt-3 flex min-h-16 flex-col gap-2">{children}</ul>
    </section>
  );
}
