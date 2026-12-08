import { readFileSync, writeFileSync } from "node:fs";
import { enumsSource } from "./enums-source.ts";

// Run from the package folder by `pnpm generate`.
const schema = readFileSync("../../apps/api/src/schema.gql", "utf8");
writeFileSync("src/enums.ts", enumsSource(schema));
console.log("✓ src/enums.ts was generated");
