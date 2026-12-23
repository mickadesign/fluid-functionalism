import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import nextPlugin from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";
import outtrue from "outtrue";
import { restrictedSyntax } from "./lib/lint/ff-checks.mjs";
import { OUTTRUE_ON, OUTTRUE_SHIPPED } from "./lib/lint/outtrue-on.mjs";

// Fluid Functionalism's own checks live in lib/lint/ff-checks.mjs, which
// /docs/guardrails reads too: one list for the linter and the page.
const shadcnRestrictedRules = {
  "no-restricted-syntax": ["error", ...restrictedSyntax("site")],
};

// Registry sources: the site checks plus the registry-only ones. A later
// block replaces no-restricted-syntax wholesale, so this one repeats them.
const registryRestrictedRules = {
  "no-restricted-syntax": ["error", ...restrictedSyntax("registry")],
};

export default [
  {
    ignores: [
      ".claude/**",
      ".next/**",
      "dist/**",
      "next-env.d.ts",
      "node_modules/**",
      "public/r/**",
      // Generated installs the parity test writes out to import.
      "tests/.parity/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
      "@next/next": nextPlugin,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
    },
  },
  // Block shadcn-reserved Tailwind tokens in Fluid Functionalism code.
  // The canonical shadcn install (components/shadcn/**) and the /compare page
  // are explicitly exempt because they need these utilities by design.
  {
    files: ["**/*.{ts,tsx}"],
    ignores: [
      "components/shadcn/**",
      "app/compare/**",
      "app/components/shadcn-previews.tsx",
    ],
    rules: shadcnRestrictedRules,
  },
  // Registry sources: the shadcn rules plus the type-scale rule. A later
  // block replaces no-restricted-syntax wholesale, so this one repeats them.
  {
    files: ["registry/**/*.{ts,tsx}"],
    // The tailwind-merge list names the role utilities on purpose.
    ignores: ["registry/default/lib/utils.ts"],
    rules: registryRestrictedRules,
  },
  // Registry sources ship into other people's projects, and a fresh
  // `create-next-app` lints them with eslint-plugin-react-hooks' full
  // recommended set (the React Compiler rules: refs, immutability,
  // static-components, set-state-in-effect, ...). Same rules here, so an
  // install never opens with lint errors the site's own CI didn't see.
  {
    files: ["registry/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  // That app's no-unused-vars has no `^_` ignore, so a prop dropped with
  // `{ key: _key, ...rest }` is a warning there. Registry code drops props
  // with omit() from registry/default/lib/omit.ts instead. Both rules are
  // errors here, so installs open with no warnings either and CI catches a
  // new one. A plain image is createElement("img"): a disable comment for a
  // @next/next rule is itself an error in a project without that plugin.
  {
    files: ["registry/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", {}],
      "@next/next/no-img-element": "error",
    },
  },
  // Outtrue (github.com/jakubkrehel/outtrue). The list of what runs, and
  // why each rule is on or off, lives in lib/docs/guardrails.ts and shows on
  // /docs/guardrails; tests/guardrails.test.ts keeps the two in step. The
  // canonical shadcn install and /compare keep shadcn's own markup, so
  // they're exempt.
  {
    files: ["**/*.tsx"],
    ignores: [
      "components/shadcn/**",
      "app/compare/**",
      "app/components/shadcn-previews.tsx",
    ],
    plugins: { outtrue },
    settings: {
      outtrue: {
        // `@/` is the repo root here, not src/.
        alias: { "@/": "" },
        primitives: ["registry/default", "registry/radix", "registry/base", "components/ui", "components/flavored"],
      },
    },
    rules: Object.fromEntries(OUTTRUE_ON.map((id) => [`outtrue/${id}`, "error"])),
  },
  {
    files: ["registry/**/*.tsx"],
    plugins: { outtrue },
    // semantic-tokens-only leaves the primitives folder alone (it's where a
    // theme maps its tokens), and here every component is a primitive.
    // Pointing it at the shared libs instead checks every component that ships.
    rules: Object.fromEntries(
      OUTTRUE_SHIPPED.map((id) => [`outtrue/${id}`, ["error", { primitives: "registry/default/lib" }]]),
    ),
  },
];
