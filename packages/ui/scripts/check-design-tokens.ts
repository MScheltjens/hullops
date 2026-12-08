/**
 * Fails when app code uses a palette colour instead of a design token:
 * `text-slate-600` instead of `text-ink-muted`, `bg-white` instead of
 * `bg-surface`. Only packages/ui/src/theme.css may name the palette, so the
 * look (and dark mode) stays defined in one place.
 *
 *   node scripts/check-design-tokens.ts <dir>…
 *
 * Run by `pnpm lint` in every workspace that uses @hullops/ui.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const PALETTE = [
  "slate",
  "gray",
  "zinc",
  "neutral",
  "stone",
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "rose",
].join("|");

const UTILITIES = [
  "bg",
  "text",
  "border",
  "border-[trblxy]",
  "ring",
  "ring-offset",
  "outline",
  "divide",
  "fill",
  "stroke",
  "from",
  "via",
  "to",
  "decoration",
  "placeholder",
  "caret",
  "accent",
  "shadow",
].join("|");

/**
 * A utility with a palette colour (`text-slate-600`, `hover:bg-sky-700/50`)
 * or plain white/black (`bg-white`). Variants (`dark:`, `hover:`) and
 * opacity (`/50`) are part of the match, so the message shows the class as
 * written.
 */
const RAW_COLOUR = new RegExp(
  String.raw`(?<![\w-])(?:[\w-]+:)*(?:${UTILITIES})-(?:(?:${PALETTE})-\d{2,3}|white|black)(?:\/\d+)?(?![\w-])`,
  "g",
);

export type Finding = { line: number; className: string };

/** Every palette class in a file's text, with its line number. */
export function findRawColours(text: string): Finding[] {
  return text.split("\n").flatMap((content, index) =>
    [...content.matchAll(RAW_COLOUR)].map((match) => ({
      line: index + 1,
      className: match[0],
    })),
  );
}

const CHECKED = /\.(tsx?|css)$/;
const SKIPPED_DIRS = new Set(["node_modules", "dist", ".next"]);

function* filesIn(path: string): Generator<string> {
  if (statSync(path).isFile()) {
    if (CHECKED.test(path)) yield path;
    return;
  }
  for (const entry of readdirSync(path)) {
    if (!SKIPPED_DIRS.has(entry)) yield* filesIn(join(path, entry));
  }
}

function main(dirs: string[]): number {
  let count = 0;
  for (const dir of dirs) {
    for (const file of filesIn(dir)) {
      if (file.endsWith("theme.css")) continue;
      for (const { line, className } of findRawColours(
        readFileSync(file, "utf8"),
      )) {
        console.error(
          `${relative(process.cwd(), file)}:${line}  ${className}  → use a token (packages/ui/src/theme.css)`,
        );
        count += 1;
      }
    }
  }
  if (count > 0) {
    console.error(`\n${count} palette colour(s); use the design tokens.`);
  }
  return count > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exit(main(process.argv.slice(2)));
}
