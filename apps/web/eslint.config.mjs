import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import unicorn from "eslint-plugin-unicorn";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The monorepo's conventions (CLAUDE.md, Rules): kebab-case file names,
  // named exports, no import cycles. The `import` plugin comes with
  // eslint-config-next; unicorn is here for filename-case only.
  {
    files: ["**/*.{ts,tsx,mjs}"],
    plugins: { unicorn },
    rules: {
      "unicorn/filename-case": ["error", { case: "kebabCase" }],
      "import/no-default-export": "error",
      "import/no-cycle": "error",
    },
  },
  // Next.js, next-intl and the tools' configs find these files by name and
  // read their default export, so they keep one.
  {
    files: [
      "src/app/**/{page,layout,loading,error,global-error,not-found,forbidden,unauthorized,template,default}.tsx",
      "src/app/**/{manifest,sitemap,robots,opengraph-image,twitter-image,icon,apple-icon}.{ts,tsx}",
      "src/shared/i18n/request.ts",
      "*.config.{ts,mjs}",
    ],
    rules: { "import/no-default-export": "off" },
  },
  // Dependencies run one way, app -> features -> shared (docs/adr/0010):
  // shared imports no feature or route, a feature only itself and shared.
  // Relative paths are caught too.
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/*", "@/app/*", "**/features/*", "**/app/*"],
              message: "shared/ can't import features or routes.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/*", "**/app/*"],
              message: "A feature can't import routes.",
            },
            {
              // src/features/<a>/x.ts reaching into src/features/<b>/:
              // one level up, not two (that is shared/).
              regex: "^(@/features/|\\.\\./[^.])",
              message:
                "A feature can't import another feature: move shared code to shared/.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
