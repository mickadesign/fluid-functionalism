// Fluid Functionalism's guardrails: the dos and don'ts of the system, as an
// ESLint flat config. Spread it at the end of eslint.config.mjs:
//
//   import fluidGuardrails from "./fluid-guardrails/index.mjs";
//   export default [...yourConfig, ...fluidGuardrails];
//
// Each rule has its own id, so one can be turned off in a later block
// ({ rules: { "ff/one-hover": "off" } }) or on one line with a reason
// (// eslint-disable-next-line ff/one-hover -- why).
// Installed components are skipped: they carry their own exact values.
// What each rule asks for, and why: https://www.fluidfunctionalism.com/docs/guardrails
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import outtrue from "outtrue";
import { checks, oneFlavor, outtrueRules } from "./checks.mjs";

const read = (file) => {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), file), "utf8"));
  } catch {
    return {};
  }
};
const shadcn = read("components.json");

/** "base", "radix", or null when components.json doesn't say. */
const flavor = /^(base|radix)-/.exec(shadcn.style ?? "")?.[1] ?? null;
const OTHER = {
  radix: { imports: "^@base-ui\\x2F", message: "This project is on Radix: use the installed component, not Base UI." },
  base: {
    imports: "^(@radix-ui\\x2F|radix-ui$)",
    message: "This project is on Base UI: use the installed component, not Radix.",
  },
};

/** One ESLint rule from a list of selectors. */
const rule = (description, message, selectors) => ({
  meta: { type: "suggestion", docs: { description }, schema: [], messages: { drift: message } },
  create: (context) =>
    Object.fromEntries(
      // Two selectors can be the same string; each reports a node once.
      [...new Set(selectors)].map((selector) => [selector, (node) => context.report({ node, messageId: "drift" })]),
    ),
});

const rules = Object.fromEntries(checks.map((c) => [c.id.slice(3), rule(c.name, c.message, c.selectors)]));
if (flavor) {
  const other = OTHER[flavor];
  rules["one-flavor"] = rule(oneFlavor.name, other.message, [`ImportDeclaration[source.value=/${other.imports}/]`]);
}

const src = existsSync(join(process.cwd(), "src")) ? "src/" : "";
const ui = (shadcn.aliases?.ui ?? "@/components/ui").replace(/^@\//, src);

const config = [
  {
    name: "fluid-guardrails",
    files: ["**/*.{jsx,tsx}"],
    ignores: [
      // Installed components, and the shared files that draw what a rule
      // points to (the one <kbd>, the one highlight). Everything else you
      // install, like the sidebar-app block, is yours to edit, so it's checked.
      `${ui}/**`,
      "**/components/ui/**",
      "**/components/{fluid-hover-highlight,queued-stack}.tsx",
      "**/hooks/use-merge-split.tsx",
      "**/lib/key-cap.tsx",
    ],
    plugins: { ff: { meta: { name: "fluid-guardrails" }, rules }, outtrue },
    settings: { outtrue: { alias: { "@/": src }, primitives: ui } },
    rules: {
      ...Object.fromEntries(Object.keys(rules).map((id) => [`ff/${id}`, "error"])),
      ...Object.fromEntries(outtrueRules.map((id) => [`outtrue/${id}`, "error"])),
    },
  },
];

export default config;
