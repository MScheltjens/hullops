# @hullops/oxlint-config

The [oxlint](https://oxc.rs/docs/guide/usage/linter) rules every workspace shares, so a convention is defined once:

- `typescript/no-floating-promises`: a promise is awaited, returned or explicitly ignored with `void`.
- `unicorn/filename-case`: kebab-case file names (`login-page.tsx`).
- `import/no-default-export`: named exports only.
- `import/no-cycle`: no import cycles.

A workspace extends it in its `.oxlintrc.json` and adds only what is its own: its environment, extra plugins (React in `apps/office`), exceptions and folder rules.

```json
{
  "extends": ["./node_modules/@hullops/oxlint-config/base.json"],
  "plugins": ["react"],
  "rules": { "react/rules-of-hooks": "error" },
  "env": { "browser": true }
}
```

- `extends` takes a file path, not a package name, hence `./node_modules/…`. Add the package as a dev dependency (`"@hullops/oxlint-config": "workspace:*"`) so the path exists.
- Plugins a workspace adds are combined with the ones listed here, not replacing them.
- The rules need `oxlint --type-aware` (`no-floating-promises` uses the types), which every workspace's `lint` script already passes.

`apps/web` uses ESLint, because the Next.js rules come as an ESLint config (`eslint-config-next`); its `eslint.config.mjs` enables the same convention rules.
