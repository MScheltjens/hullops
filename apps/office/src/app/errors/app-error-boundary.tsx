import { Component, type ReactNode } from "react";
import { Button } from "@hullops/ui/button";

/**
 * The last resort, around everything in main.tsx: for errors outside the
 * router's own boundaries, e.g. in a provider or in ErrorPage itself. The
 * translations may be what failed, so the text is here in both languages,
 * like global-error.tsx in apps/web.
 *
 * A class, because React still has no hook for catching render errors.
 */
export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-sm px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p lang="de" className="mt-1 text-ink-muted">
          Etwas ist schiefgelaufen
        </p>
        <Button
          fullWidth
          className="mt-8"
          onClick={() => window.location.reload()}
        >
          Try again · <span lang="de">Erneut versuchen</span>
        </Button>
      </div>
    );
  }
}
