import type { ComponentProps, ReactNode } from "react";
import { cx } from "./class-names";

/** The classes of a text input, for inputs that don't use TextField. */
export function inputClass({ invalid = false }: { invalid?: boolean } = {}) {
  return cx(
    // font-normal: an input can sit inside a bold <label>. py-1.5 gives a
    // textarea some room and keeps an input at 36px in apps/office.
    "min-h-control rounded-md border bg-surface transition-colors motion-reduce:transition-none px-3 py-1.5 text-base font-normal text-ink placeholder:text-ink-muted",
    "focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/30",
    invalid ? "border-danger" : "border-line",
  );
}

type TextFieldProps = Omit<ComponentProps<"input">, "id" | "className"> & {
  /** Links the label, hint and error to the input. Unique on the page. */
  id: string;
  label: ReactNode;
  /** Help shown below the input, e.g. a format. */
  hint?: ReactNode;
  /** What's wrong with the value; marks the input invalid. */
  error?: ReactNode;
};

/**
 * A labelled text input with an optional hint and error. The label is tied
 * to the input (`htmlFor`), and hint and error are read out with it
 * (`aria-describedby`); an error also sets `aria-invalid`.
 *
 * The id is a prop rather than generated: generating one needs a hook
 * (useId), and the components here stay hook-free so they also work as
 * React Server Components in apps/web.
 */
export function TextField({
  id,
  label,
  hint,
  error,
  ...input
}: TextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = cx(hintId, errorId) || undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={inputClass({ invalid: Boolean(error) })}
      />
      {hint && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
