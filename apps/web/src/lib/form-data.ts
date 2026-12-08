/** Small helpers for reading submitted forms, shared by the input builders. */

/** A text field: trimmed, and undefined when left empty. */
export function text(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined;
}

/** A number field: undefined when empty (or not a number). */
export function number(formData: FormData, name: string): number | undefined {
  const value = text(formData, name);
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

/**
 * What an input builder returns: the input for the API, typed from its
 * schema, or the names of the fields that are missing or not valid.
 */
export type Built<T> =
  { input: T; invalid?: never } | { input?: never; invalid: string[] };

/**
 * Reads a form into an API input and checks its *shape* on the way: required
 * fields present, codes one of the schema's values, numbers numeric. A
 * submitted form is untrusted data, so this is what lets a builder return
 * the schema's input type instead of loose strings.
 *
 * Business rules (a valid IMO number, start before due date, details that
 * match the service type) stay in the API, which reports them all at once;
 * repeating them here would only let the two drift apart.
 *
 *   const form = readForm(formData);
 *   return form.done({ name: form.required("name"), note: form.text("note") });
 *
 * A required field that is missing reads as a placeholder ("" or 0) and is
 * recorded; `done` then returns `{ invalid }`, so a placeholder never
 * reaches the API.
 */
export function readForm(formData: FormData) {
  const invalid: string[] = [];
  const isOneOf = <T extends string>(list: readonly T[], value: string) =>
    (list as readonly string[]).includes(value);

  const reader = {
    /** An optional text: trimmed, undefined when empty. */
    text: (name: string) => text(formData, name),

    /** A required text. */
    required(name: string): string {
      const value = text(formData, name);
      if (value === undefined) invalid.push(name);
      return value ?? "";
    },

    /** An optional number; text that isn't a number is invalid. */
    number(name: string): number | undefined {
      const raw = text(formData, name);
      if (raw === undefined) return undefined;
      const value = Number(raw);
      if (Number.isNaN(value)) invalid.push(name);
      return value;
    },

    /** A required number. */
    requiredNumber(name: string): number {
      const value = reader.number(name);
      if (value === undefined) invalid.push(name);
      return value ?? 0;
    },

    /** An optional code from `list`, such as a role. */
    oneOf<T extends string>(name: string, list: readonly T[]): T | undefined {
      const value = text(formData, name);
      if (value === undefined) return undefined;
      if (!isOneOf(list, value)) {
        invalid.push(name);
        return undefined;
      }
      return value as T;
    },

    /** A required code from `list`. */
    requiredOneOf<T extends string>(name: string, list: readonly T[]): T {
      const value = reader.oneOf(name, list);
      if (value === undefined && !invalid.includes(name)) invalid.push(name);
      return value ?? list[0];
    },

    /** Every checked code of a group of checkboxes; empty when none is. */
    allOf<T extends string>(name: string, list: readonly T[]): T[] {
      const values = formData.getAll(name).map(String);
      if (values.some((value) => !isOneOf(list, value))) invalid.push(name);
      return values.filter((value): value is T => isOneOf(list, value));
    },

    /** Every value of a repeated field (e.g. checked ids). */
    strings: (name: string): string[] =>
      formData.getAll(name).filter((v): v is string => typeof v === "string"),

    /** The input, or the fields that failed. */
    done<T>(input: T): Built<T> {
      return invalid.length > 0 ? { invalid } : { input };
    },
  };
  return reader;
}
