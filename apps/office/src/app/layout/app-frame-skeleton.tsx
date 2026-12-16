import { Skeleton } from "@hullops/ui/skeleton";

/** What shows until the session loader is done: the frame, without content. */
export function AppFrameSkeleton() {
  return (
    <div className="min-h-screen" aria-hidden="true">
      <div className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-4 w-14" />
        </div>
      </div>
      <div className="mx-auto max-w-6xl space-y-4 p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}
