import type { ComponentProps } from "react";
import { cx } from "./class-names";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonStyle = {
  variant?: ButtonVariant;
  /** As wide as its container, e.g. the submit button of a narrow form. */
  fullWidth?: boolean;
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "border border-line bg-surface text-ink hover:bg-surface-muted",
  ghost: "text-accent hover:bg-surface-muted",
  danger: "bg-danger text-on-accent hover:opacity-90",
};

const BASE =
  "inline-flex min-h-control items-center justify-center gap-2 rounded-md px-4 font-medium transition-colors motion-reduce:transition-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-60";

/**
 * The classes of a button. For anything that should look like one but isn't
 * a <button>: a link, with whichever router the app uses.
 *
 *   <Link to="/" className={buttonClass({ variant: "secondary" })}>…</Link>
 */
export function buttonClass({
  variant = "primary",
  fullWidth = false,
}: ButtonStyle = {}): string {
  return cx(BASE, VARIANTS[variant], fullWidth && "w-full");
}

type ButtonProps = ComponentProps<"button"> & ButtonStyle;

/**
 * A button in the HullOps style. `type` defaults to "button", not the HTML
 * default "submit": a button inside a form then never submits it by
 * accident; a submit button says `type="submit"`.
 *
 * `className` is added after the style, for layout (`self-start`, `mt-4`).
 * It doesn't reliably override the style's own classes: pick a variant.
 */
export function Button({
  variant,
  fullWidth,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonClass({ variant, fullWidth }), className)}
      {...props}
    />
  );
}
