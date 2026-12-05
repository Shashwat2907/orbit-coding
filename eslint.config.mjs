import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-standalone/**",
    ".worker/**",
    "work/**",
    "outputs/**",
    "local-data/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Rebuilt extension/preview bundles are not authored source.
    "extension/assets/**",
    "extension/guide-assets/**",
    "public/extension-preview/**",
    "public/guide-preview/**",
  ]),
  {
    rules: {
      // Destructuring a key out of a rest object deliberately omits it. Keep
      // unused-variable checks on; don't report these redaction/filter keys.
      "@typescript-eslint/no-unused-vars": ["warn", { ignoreRestSiblings: true }],
    },
  },
  {
    files: ["components/ui/button.tsx"],
    rules: {
      // These files are vendored verbatim from shadcn@4.17.0. Keep the
      // registry source intact while applying the stricter rules to Site code.
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;
