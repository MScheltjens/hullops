import { Skeleton } from "@hullops/ui/skeleton";
import { LoadingShell } from "@/components/loading-shell";

/**
 * Shown right after tapping a link, while the server fetches the next page,
 * for every page without a loading.tsx of its own. On a slow yard connection
 * that's what tells people their tap worked.
 */
export default function Loading() {
  return (
    <LoadingShell>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72" />
      <Skeleton className="h-40 w-full" />
    </LoadingShell>
  );
}
