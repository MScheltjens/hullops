# @hullops/tsconfig

Shared TypeScript settings: one level of strictness for every workspace, and a preset per kind of workspace, so each workspace's own `tsconfig.json` holds only what is really its own.

| Preset         | Extends        | For                                                                         | Adds                                                                                                                                           |
| -------------- | -------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `base.json`    |                | everything (through the presets)                                            | `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `isolatedModules`, `resolveJsonModule`, `skipLibCheck`, ES2023 |
| `bundler.json` | `base.json`    | code compiled by a bundler or Node's type stripping                         | `moduleResolution: bundler`, `noEmit`, `verbatimModuleSyntax`, `erasableSyntaxOnly`                                                            |
| `react.json`   | `bundler.json` | `apps/office`, `packages/ui`, `packages/vitest-config`                      | DOM libs, `jsx: react-jsx`                                                                                                                     |
| `next.json`    | `react.json`   | `apps/web`                                                                  | `allowJs`, `esModuleInterop`, `incremental`                                                                                                    |
| `library.json` | `bundler.json` | `packages/graphql`, `packages/vocabulary`, `apps/office`'s `vite.config.ts` | ES2023 without the DOM, Node's types                                                                                                           |
| `nest.json`    | `base.json`    | `apps/api`                                                                  | CommonJS (`nodenext`), decorators and their metadata, declarations and source maps                                                             |

Presets are named after the runtime, not the app: a second Next.js or React app extends the same one.

```jsonc
// apps/office/tsconfig.app.json
{
  "extends": "@hullops/tsconfig/react.json",
  "compilerOptions": {
    "types": ["vite/client", "@hullops/vitest-config/jest-dom"],
    "paths": { "@/*": ["./src/*"] },
    "plugins": [
      {
        "name": "gql.tada/ts-plugin",
        "schema": "../../apps/api/src/schema.gql",
        "tadaOutputLocation": "../../packages/graphql/src/graphql-env.d.ts",
      },
    ],
  },
  "include": ["src"],
}
```

## What stays in each workspace

- **Relative paths:** `paths`, `include`, `outDir`, `rootDir`, `tsBuildInfoFile`, the gql.tada plugin's schema. TypeScript resolves them from the file that declares them.
- **Arrays a workspace extends:** `types` and `plugins`. `extends` replaces arrays instead of merging them, so a workspace that sets `types` lists all of its own (`apps/api`: `["node", "jest"]`).

A new compiler option goes into `base.json` if it holds everywhere, into a preset if it holds for that kind of workspace, and into the workspace otherwise.

Add the package as a dev dependency: `"@hullops/tsconfig": "workspace:*"`.
