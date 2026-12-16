import { Skeleton } from "@hullops/ui/skeleton";
import { LoadingShell } from "@/components/loading-shell";

/** Title, facts and the history, as the order page lays them out. */
export default function Loading() {
  return (
    <LoadingShell>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </LoadingShell>
  );
}
