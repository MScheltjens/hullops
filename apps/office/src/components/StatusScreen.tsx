import type { ReactNode } from "react";

/** A title, a short message and actions: for the not-found and error pages. */
export default function StatusScreen({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-slate-600">{message}</p>
      <div className="mt-8 flex justify-center gap-3">{children}</div>
    </div>
  );
}

export const primaryAction =
  "rounded-md bg-sky-700 px-4 py-2 font-medium text-white hover:bg-sky-800";
export const secondaryAction =
  "rounded-md border border-slate-300 px-4 py-2 font-medium hover:bg-slate-100";
