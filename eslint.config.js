import js from "@eslint/js";
import globals from "globals";
import tslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["dist", "public/mockServiceWorker.js"]),
  {
    files: ["eslint.config.js", "scripts/**/*.mjs"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tslint.configs.strictTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    plugins: {
      react,
      "simple-import-sort": simpleImportSort,
    },
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    settings: {
      react: {
        version: "detect",
      },
    },
    rules: {
      // TypeScript rules
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          enableAutofixRemoval: { imports: true },
        },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/strict-boolean-expressions": "error",
      // antd handlers (onFinish/onConfirm/onClick on Buttons) routinely
      // accept async functions — skip JSX attribute checks to avoid
      // wrapping every async handler. Still flags non-attribute misuse
      // (e.g. async functions assigned to void-returning store actions).
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],

      // Import rules. Default grouping keeps side-effect imports first in their
      // original order, then packages, then `@/` absolute imports, then relative.
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      // Keep static relative imports in the same directory. Use `@/` across directories.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["../**", "..", "./*/**"],
              message: "Use the @/ alias for imports outside this directory.",
            },
          ],
        },
      ],

      // React rules
      "react-hooks/exhaustive-deps": "error",
      "react/jsx-uses-react": "off",
      "react/react-in-jsx-scope": "off",
      "react/jsx-key": "error",
      "react/no-array-index-key": "error",
      "react/jsx-no-constructed-context-values": "error",
      "react/self-closing-comp": "warn",
      "react/jsx-no-target-blank": "error",
      "react/jsx-curly-brace-presence": ["warn", { props: "never", children: "never" }],
      "react/jsx-max-depth": ["error", { max: 5 }],

      // Code size & complexity guardrails. New code that exceeds these
      // limits should be refactored or, in rare justified cases, given
      // a per-file override below.
      "max-lines": ["error", { max: 500, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true, IIFEs: true }],
      complexity: ["error", { max: 12 }],
      "max-depth": ["error", 4],
      "max-params": ["error", 4],
    },
  },
  // Vite and Vitest load config files through Node before the `@` alias is
  // available, so config-time modules must use relative paths.
  {
    files: ["src/config/apiEnvironment.ts", "vite.config.ts", "vite.shared.ts", "vitest.config.ts"],
    rules: {
      "no-restricted-imports": "off",
    },
  },
  // Zustand stores are flat objects whose `create()` callback is one large
  // arrow by design — `max-lines-per-function` is a false positive there.
  // We still enforce file-level size and complexity caps on individual
  // action methods.
  {
    files: ["src/stores/**/*.{ts,tsx}"],
    rules: {
      "max-lines-per-function": "off",
    },
  },
  prettier,
]);
