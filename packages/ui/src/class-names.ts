/** Joins class names and skips the falsy ones: `cx("a", isOpen && "b")`. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
