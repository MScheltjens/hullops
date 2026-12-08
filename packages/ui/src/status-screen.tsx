import type { ReactNode } from "react";

/**
 * A whole-page message with actions: not found, an error, "use the mobile
 * app". The texts come translated from the app; the actions are its own
 * buttons and links (styled with buttonClass).
 */
export function StatusScreen({
  title,
  message,
  children,
}: {
  title: ReactNode;
  message: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-ink-muted">{message}</p>
      {children && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {children}
        </div>
      )}
    </div>
  );
}
