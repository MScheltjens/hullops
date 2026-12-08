import { describe, expect, it } from "vitest";
import { findRawColours } from "./check-design-tokens";

const classes = (text: string) =>
  findRawColours(text).map(({ className }) => className);

describe("findRawColours", () => {
  it("finds palette colours, with their variants and opacity", () => {
    expect(
      classes(
        'className="text-slate-600 hover:bg-sky-700/50 dark:border-zinc-800"',
      ),
    ).toEqual([
      "text-slate-600",
      "hover:bg-sky-700/50",
      "dark:border-zinc-800",
    ]);
  });

  it("finds plain white and black", () => {
    expect(classes('"bg-white text-black"')).toEqual([
      "bg-white",
      "text-black",
    ]);
  });

  it("accepts the design tokens", () => {
    expect(
      classes(
        '"bg-surface text-ink-muted border-line bg-accent text-on-accent bg-danger-soft"',
      ),
    ).toEqual([]);
  });

  it("ignores lookalikes that aren't colour utilities", () => {
    expect(
      classes('"text-sm min-h-control border-2 slate-600 my-text-slate-600x"'),
    ).toEqual([]);
  });

  it("reports the line", () => {
    expect(findRawColours("ok\n  bg-red-50\n")).toEqual([
      { line: 2, className: "bg-red-50" },
    ]);
  });
});
