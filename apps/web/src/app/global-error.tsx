"use client"; // Error boundaries are Client Components.

import { buttonClass } from "@hullops/ui/button";
import "../styles/globals.css";

/**
 * The last resort, for when the root layout itself crashes. It replaces that
 * layout, so it brings its own <html> and <body>, and there is no language or
 * translation provider. That's why the text is here, in both languages,
 * instead of in messages/*.json.
 */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">
        <title>HullOps</title>
        <div className="m-auto w-full max-w-sm px-4 py-16 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            Something went wrong
          </h1>
          <p lang="de" className="mt-1 text-ink-muted">
            Etwas ist schiefgelaufen
          </p>
          <button
            type="button"
            onClick={retry}
            className={`${buttonClass()} mt-8 w-full`}
          >
            Try again · Erneut versuchen
          </button>
        </div>
      </body>
    </html>
  );
}
