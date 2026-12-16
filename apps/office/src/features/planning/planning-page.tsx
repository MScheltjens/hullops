import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Alert } from "@hullops/ui/alert";
import { Button, buttonClass } from "@hullops/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useFormatter, useTranslations } from "use-intl";
import { ApiError } from "@/shared/api/api-error";
import { BoardColumn } from "./board-column";
import { buildBoard, type Person } from "./crew-board";
import { planningBoardQuery } from "./planning-query";
import { useMoveWorker } from "./use-move-worker";
import { WorkerCard } from "./worker-card";
import { addWeeks, isoWeek, parseWeekParam, toDateOnly } from "./week";

/** The droppable id of the "unplanned" column; vessel columns use their id. */
const UNPLANNED_ID = "unplanned";

/**
 * The weekly crew plan: a column per vessel and one for the workers who are
 * on none. The week is in the URL (`?week=2026-12-21`, any date in the week
 * works), so a view can be shared. There is no live update: the board is
 * fetched again when the window gets focus and after every move.
 */
export function PlanningPage() {
  const t = useTranslations("planning");
  const format = useFormatter();
  const [searchParams, setSearchParams] = useSearchParams();
  // "Now" is read once: the default week shouldn't change under the user's
  // hands when the page stays open over midnight on a Sunday.
  const [now] = useState(() => new Date());
  const week = parseWeekParam(searchParams.get("week"), now);
  const weekStart = toDateOnly(week);

  const board = useQuery(planningBoardQuery(weekStart));
  const move = useMoveWorker(weekStart);

  const sensors = useSensors(
    // A small distance, so a click on a card isn't taken for a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  function goToWeek(offset: number) {
    setSearchParams({ week: toDateOnly(addWeeks(week, offset)) });
  }

  if (board.isPending) {
    return (
      <p className="text-ink-muted" role="status">
        {t("loading")}
      </p>
    );
  }
  if (board.isError) {
    return (
      <Alert>
        {t("loadFailed")}{" "}
        <Button variant="secondary" onClick={() => void board.refetch()}>
          {t("retry")}
        </Button>
      </Alert>
    );
  }

  const { crewPlan, vessels, users } = board.data;
  const layout = buildBoard(users, vessels, crewPlan);
  const vesselOf = new Map(crewPlan.map((row) => [row.user.id, row.vessel.id]));
  const everyone: Person[] = [
    ...layout.unplanned,
    ...layout.columns.flatMap((column) => column.crew),
  ];

  function moveTo(worker: Person, vessel: Person | null) {
    move.mutate({ worker, vessel });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    const worker = everyone.find((person) => person.id === active.id);
    if (!worker) return;
    const target =
      over.id === UNPLANNED_ID
        ? null
        : (vessels.find((vessel) => vessel.id === over.id) ?? null);
    // Dropped on a column that doesn't exist: nothing to do.
    if (over.id !== UNPLANNED_ID && !target) return;
    // Dropped back where it came from: nothing to send.
    if ((vesselOf.get(worker.id) ?? null) === (target?.id ?? null)) return;
    moveTo(worker, target);
  }

  const columnName = (id: string | number) =>
    id === UNPLANNED_ID
      ? t("unplanned")
      : (vessels.find((vessel) => vessel.id === id)?.name ?? String(id));
  const workerName = (id: string | number) =>
    everyone.find((person) => person.id === id)?.name ?? String(id);

  // What a screen reader says while a card is carried (dnd-kit's defaults
  // are English only).
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      t("announce.pickedUp", { name: workerName(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t("announce.over", {
            name: workerName(active.id),
            column: columnName(over.id),
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t("announce.dropped", {
            name: workerName(active.id),
            column: columnName(over.id),
          })
        : t("announce.cancelled", { name: workerName(active.id) }),
    onDragCancel: ({ active }) =>
      t("announce.cancelled", { name: workerName(active.id) }),
  };

  const failure = move.error
    ? move.error instanceof ApiError &&
      (move.error.code === "FORBIDDEN" ||
        move.error.code === "NOT_FOUND" ||
        move.error.code === "BAD_REQUEST")
      ? t("moveRefused")
      : t("moveFailed")
    : null;

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <nav
        aria-label={t("weekNav")}
        className="mt-4 flex flex-wrap items-center gap-3"
      >
        <Button variant="secondary" onClick={() => goToWeek(-1)}>
          {t("previousWeek")}
        </Button>
        <p className="font-medium" aria-live="polite">
          {t("week", {
            number: isoWeek(week),
            from: format.dateTime(week, {
              dateStyle: "medium",
              timeZone: "UTC",
            }),
          })}
        </p>
        <Button variant="secondary" onClick={() => goToWeek(1)}>
          {t("nextWeek")}
        </Button>
        <Link
          to={{ search: "" }}
          className={buttonClass({ variant: "secondary" })}
        >
          {t("thisWeek")}
        </Link>
      </nav>

      {failure && <Alert className="mt-4">{failure}</Alert>}

      <DndContext
        sensors={sensors}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t("announce.instructions") },
        }}
        onDragEnd={handleDragEnd}
      >
        <div className="mt-6 flex gap-4 overflow-x-auto pb-4">
          <BoardColumn
            id={UNPLANNED_ID}
            title={t("unplanned")}
            count={layout.unplanned.length}
          >
            {layout.unplanned.map((worker) => (
              <WorkerCard
                key={worker.id}
                worker={worker}
                vessels={vessels}
                currentVesselId={null}
                onMove={(vessel) => moveTo(worker, vessel)}
              />
            ))}
          </BoardColumn>
          {layout.columns.map(({ vessel, crew }) => (
            <BoardColumn
              key={vessel.id}
              id={vessel.id}
              title={vessel.name}
              count={crew.length}
            >
              {crew.map((worker) => (
                <WorkerCard
                  key={worker.id}
                  worker={worker}
                  vessels={vessels}
                  currentVesselId={vessel.id}
                  onMove={(target) => moveTo(worker, target)}
                />
              ))}
            </BoardColumn>
          ))}
        </div>
      </DndContext>
    </>
  );
}
