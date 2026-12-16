import { Skeleton } from "@hullops/ui/skeleton";
import { LoadingShell } from "@/components/loading-shell";

/** Heading and one block per vessel, as the planning page lays them out. */
export default function Loading() {
  return (
    <LoadingShell>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-36 w-full" />
      ))}
    </LoadingShell>
  );
}
