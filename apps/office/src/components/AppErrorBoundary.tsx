import { Component, type ReactNode } from "react";

/**
 * The last resort, around everything in main.tsx: for errors outside the
 * router's own boundaries, e.g. in a provider or in ErrorPage itself. The
 * translations may be what failed, so the text is here in both languages,
 * like global-error.tsx in apps/web.
 *
 * A class, because React still has no hook for catching render errors.
 */
export default class AppErrorBoundary extends Component<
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
        <p lang="de" className="mt-1 text-slate-600">
          Etwas ist schiefgelaufen
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-8 w-full rounded-md bg-sky-700 px-4 py-2 font-medium text-white hover:bg-sky-800"
        >
          Try again · <span lang="de">Erneut versuchen</span>
        </button>
      </div>
    );
  }
}
