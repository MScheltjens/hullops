import { useDraggable } from "@dnd-kit/core";
import { useTranslations } from "use-intl";
import type { Person } from "./crew-board";

type WorkerCardProps = {
  worker: Person;
  vessels: Person[];
  /** The vessel the worker is on now, `null` when unplanned. */
  currentVesselId: string | null;
  onMove: (vessel: Person | null) => void;
};

/**
 * One worker. Drag the card (mouse, touch, or Space and the arrow keys with
 * dnd-kit's keyboard sensor), or use the "Move to" list: it does the same
 * through the same move, and works with a screen reader or a keyboard
 * without having to steer across the board in small steps.
 */
export function WorkerCard({
  worker,
  vessels,
  currentVesselId,
  onMove,
}: WorkerCardProps) {
  const t = useTranslations("planning");
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: worker.id,
  });

  return (
    <li
      className={`rounded-md border border-line bg-surface p-2 text-sm ${isDragging ? "opacity-50" : ""}`}
    >
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        className="cursor-grab font-medium"
      >
        {worker.name}
      </div>
      <select
        aria-label={t("moveWorker", { name: worker.name })}
        value={currentVesselId ?? ""}
        onChange={(event) =>
          onMove(vessels.find((v) => v.id === event.target.value) ?? null)
        }
        className="mt-2 min-h-control w-full rounded-md border border-line bg-surface px-2 text-xs text-ink"
      >
        <option value="">{t("unplanned")}</option>
        {vessels.map((vessel) => (
          <option key={vessel.id} value={vessel.id}>
            {vessel.name}
          </option>
        ))}
      </select>
    </li>
  );
}
