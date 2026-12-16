import { Skeleton } from "@hullops/ui/skeleton";
import { LoadingShell } from "@/components/loading-shell";

/** Heading, filter row and a few order cards, as the list page lays them out. */
export default function Loading() {
  return (
    <LoadingShell>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-control w-36" />
        <Skeleton className="h-control w-36" />
        <Skeleton className="h-control w-36" />
      </div>
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full" />
      ))}
    </LoadingShell>
  );
}
