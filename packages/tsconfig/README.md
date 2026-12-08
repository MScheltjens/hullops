# @hullops/tsconfig

Shared TypeScript settings, so every workspace is equally strict.

| File           | For                                                                                          | Adds                                                                                                                                                  |
| -------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base.json`    | every workspace                                                                              | `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `isolatedModules`, `resolveJsonModule`, `skipLibCheck`, target ES2023 |
| `bundler.json` | `apps/web`, `apps/office`, `packages/*` (compiled by Next.js, Vite or Node's type stripping) | `moduleResolution: bundler`, `noEmit`, `verbatimModuleSyntax`, `erasableSyntaxOnly`                                                                   |

`apps/api` extends `base.json` only: Nest compiles it to CommonJS (`nodenext`) and needs decorators.

```jsonc
{
  "extends": "@hullops/tsconfig/bundler.json",
  "compilerOptions": {
    "lib": ["ES2023", "DOM"],
    "paths": { "@/*": ["./src/*"] },
  },
}
```

What stays in each workspace: `lib`, `types`, `jsx`, `paths`, `include` and editor plugins (the gql.tada plugin). Relative paths resolve from the file that declares them, and `extends` replaces arrays instead of merging them, so these can't be shared.

Add it as a dev dependency: `"@hullops/tsconfig": "workspace:*"`.
