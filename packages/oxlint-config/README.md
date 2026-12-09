# @hullops/oxlint-config

The [oxlint](https://oxc.rs/docs/guide/usage/linter) rules every workspace shares, so a convention is defined once:

- `typescript/no-floating-promises`: a promise is awaited, returned or explicitly ignored with `void`.
- `unicorn/filename-case`: kebab-case file names (`login-page.tsx`).
- `import/no-default-export`: named exports only.
- `import/no-cycle`: no import cycles.

Three presets, each extending the one before it, so a workspace extends exactly one file:

| Preset       | For                                                                             | Adds                                                                           |
| ------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `base.json`  | (through the others)                                                            | the rules above                                                                |
| `node.json`  | `apps/api`, `packages/graphql`, `packages/vocabulary`, `packages/vitest-config` | Node's globals                                                                 |
| `react.json` | `apps/office`, `packages/ui`                                                    | React's rules of hooks, exhaustive deps, Fast Refresh exports; browser globals |

A workspace adds only what is its own: exceptions (the API's `test/global-setup.ts` default export), ignored files, and folder rules (`apps/office`'s dependency direction).

```json
{
  "extends": ["./node_modules/@hullops/oxlint-config/react.json"],
  "overrides": [
    {
      "files": ["src/shared/**"],
      "rules": { "no-restricted-imports": ["error", { "patterns": ["…"] }] }
    }
  ]
}
```

- `extends` takes a file path, not a package name, hence `./node_modules/…`. Add the package as a dev dependency (`"@hullops/oxlint-config": "workspace:*"`) so the path exists.
- Plugins a workspace adds are combined with the ones listed here, not replacing them.
- The rules need `oxlint --type-aware` (`no-floating-promises` uses the types), which every workspace's `lint` script already passes.

`apps/web` uses ESLint, because the Next.js rules come as an ESLint config (`eslint-config-next`); its `eslint.config.mjs` enables the same convention rules.
