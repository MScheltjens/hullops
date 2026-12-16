import { buildSchema, parse, validate } from "graphql";
import { QUERY_LIMITS, queryLimitsRule } from "./query-limits";

const schema = buildSchema(`
  type Node { id: ID! child: Node name: String }
  type Query { node: Node nodes: [Node!]! }
  type Mutation { touch: Node }
`);

const errorsFor = (source: string) =>
  validate(schema, parse(source), [queryLimitsRule]);

/** `a0: node { id } a1: node { id } …` with `count` aliases. */
const aliased = (count: number) =>
  Array.from({ length: count }, (_, i) => `a${i}: node { id }`).join(" ");

/** `node { child { child { … id } } }` with `levels` fields in total. */
const nested = (levels: number): string =>
  levels === 1 ? "id" : `child { ${nested(levels - 1)} }`;

describe("queryLimitsRule", () => {
  it("accepts a plain query", () => {
    expect(errorsFor("{ node { id name child { id } } }")).toEqual([]);
  });

  describe("root fields (what aliases multiply)", () => {
    it("accepts exactly the limit", () => {
      expect(errorsFor(`{ ${aliased(QUERY_LIMITS.rootFields)} }`)).toEqual([]);
    });

    it("refuses one over the limit, with BAD_REQUEST and a clear message", () => {
      const [error, ...rest] = errorsFor(
        `{ ${aliased(QUERY_LIMITS.rootFields + 1)} }`,
      );

      expect(rest).toEqual([]);
      expect(error.message).toBe(
        `Query has ${QUERY_LIMITS.rootFields + 1} root fields; the limit is ${QUERY_LIMITS.rootFields}. Split it into several requests.`,
      );
      expect(error.extensions.limit).toBe("rootFields");
    });

    it("counts root fields reached through a fragment", () => {
      const fields = aliased(QUERY_LIMITS.rootFields + 1);

      expect(
        errorsFor(`query { ...All } fragment All on Query { ${fields} }`),
      ).toHaveLength(1);
    });

    it("applies to mutations too", () => {
      const touches = Array.from(
        { length: QUERY_LIMITS.rootFields + 1 },
        (_, i) => `t${i}: touch { id }`,
      ).join(" ");

      expect(errorsFor(`mutation { ${touches} }`)).toHaveLength(1);
    });
  });

  describe("depth", () => {
    it("accepts exactly the limit", () => {
      // `node` is level 1, so the nesting has `depth` levels in all.
      expect(
        errorsFor(`{ node { ${nested(QUERY_LIMITS.depth - 1)} } }`),
      ).toEqual([]);
    });

    it("refuses one level more", () => {
      const [error] = errorsFor(`{ node { ${nested(QUERY_LIMITS.depth)} } }`);

      expect(error.message).toBe(
        `Query is ${QUERY_LIMITS.depth + 1} levels deep; the limit is ${QUERY_LIMITS.depth}.`,
      );
      expect(error.extensions.limit).toBe("depth");
    });

    it("counts depth through fragments", () => {
      const query = `{ node { ...Deep } } fragment Deep on Node { ${nested(QUERY_LIMITS.depth)} }`;

      expect(errorsFor(query)).toHaveLength(1);
    });
  });

  describe("total fields", () => {
    it("refuses a fragment used so often that the operation grows past the limit", () => {
      // Each use of the fragment selects 11 fields, in few root fields.
      const fragment = `fragment F on Node { ${"id ".repeat(11)} }`;
      const uses = Math.ceil(QUERY_LIMITS.fields / 11) + 1;
      // Spread over root fields, so only the field total can refuse it.
      const perRoot = Math.ceil(uses / QUERY_LIMITS.rootFields);
      const roots = Array.from(
        { length: QUERY_LIMITS.rootFields },
        (_, i) => `r${i}: node { ${"...F ".repeat(perRoot)} }`,
      ).join(" ");

      const [error] = errorsFor(`{ ${roots} } ${fragment}`);

      expect(error.message).toContain("more than");
      expect(error.extensions.limit).toBe("fields");
    });
  });

  it("skips introspection, so GraphiQL and codegen keep working", () => {
    const names = Array.from(
      { length: QUERY_LIMITS.rootFields + 5 },
      (_, i) => `s${i}: __schema { queryType { name } }`,
    ).join(" ");

    expect(errorsFor(`{ ${names} }`)).toEqual([]);
  });

  it("does not loop on a fragment cycle (another rule reports it)", () => {
    const query = `{ node { ...A } } fragment A on Node { child { ...B } } fragment B on Node { child { ...A } }`;

    expect(() => errorsFor(query)).not.toThrow();
  });
});
