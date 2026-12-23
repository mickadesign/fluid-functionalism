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
import { checks, oneFlavor, oneIconSet, outtrueRules } from "./checks.mjs";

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
const folder = (alias, fallback) => (shadcn.aliases?.[alias] ?? fallback).replace(/^@\//, src);
const ui = folder("ui", "@/components/ui");
const lib = folder("lib", "@/lib");

/** Every icon library, by the name components.json and lib/icons-<set> use. */
const ICON_PACKAGES = {
  lucide: "lucide-react",
  tabler: "@tabler\\x2Ficons-react",
  phosphor: "@phosphor-icons\\x2F.*",
  hugeicons: "@hugeicons\\x2F.*",
  untitledui: "@untitledui\\x2Ficons.*",
  radix: "@radix-ui\\x2Freact-icons",
  remixicon: "@remixicon\\x2Freact",
  heroicons: "@heroicons\\x2F.*",
  "react-icons": "react-icons(\\x2F.*)?",
};
const installedSets = ["fluid", "tabler", "phosphor", "hugeicons", "untitledui"].filter((set) =>
  existsSync(join(process.cwd(), lib, `icons-${set}.tsx`)),
);
const iconSets = installedSets.length ? installedSets : [shadcn.iconLibrary ?? "lucide"];
// The Fluid set covers the slots components use; Lucide fills in the rest.
const allowedSets = iconSets.includes("fluid") ? [...iconSets, "lucide"] : iconSets;
// A library this list doesn't know could be anything, so the rule stays off.
if (allowedSets.every((set) => set === "fluid" || set in ICON_PACKAGES)) {
  const others = Object.keys(ICON_PACKAGES).filter((set) => !allowedSets.includes(set));
  rules["one-icon-set"] = rule(
    oneIconSet.name,
    `This project's icons are ${allowedSets.join(" and ")}: take the icon from there, or from useIcons() for a slot the components already have.`,
    [`ImportDeclaration[source.value=/^(${others.map((set) => ICON_PACKAGES[set]).join("|")})$/]`],
  );
}

// In a monorepo the components can live in another package. The rules that
// compare your code with them need the files, so they stay off there.
const hasUi = existsSync(join(process.cwd(), ui));
const NEEDS_UI = ["layout-only-classname", "no-reach-in-selectors"];

const rebuilt = outtrue.rules["no-rebuilt-primitives"];
if (hasUi) rules["use-installed"] = {
  ...rebuilt,
  create(context) {
    const listRows = /\buse(Register)?FluidHover(Item)?\b/.test(context.sourceCode.text);
    if (!listRows) return rebuilt.create(context);
    const report = (problem) => {
      const tag = problem.node?.type === "JSXElement" ? problem.node.openingElement : problem.node;
      const row = tag?.name?.name === "button" && tag.attributes.some((a) => a.name?.name === "ref");
      if (!row) context.report(problem);
    };
    return rebuilt.create(Object.create(context, { report: { value: report } }));
  },
};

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
      "**/lib/{key-cap,icon-context,icons-*}.tsx",
    ],
    plugins: { ff: { meta: { name: "fluid-guardrails" }, rules }, outtrue },
    settings: { outtrue: { alias: { "@/": src }, ...(hasUi && { primitives: ui }) } },
    rules: {
      ...Object.fromEntries(Object.keys(rules).map((id) => [`ff/${id}`, "error"])),
      ...Object.fromEntries(outtrueRules.map((id) => [`outtrue/${id}`, "error"])),
      // Side padding makes room for an icon laid over a component's edge, and
      // a container's padding belongs to what you put in it.
      "outtrue/layout-only-classname": [
        "error",
        {
          allow: ["^p[lrse]-"],
          allowFor: Object.fromEntries(
            ["Card", "Dialog", "Sidebar"]
              .flatMap((name) => [name, `${name}Header`, `${name}Content`, `${name}Footer`])
              .concat("DropdownContent")
              .map((name) => [name, ["^p[xytb]?-", "^gap-"]]),
          ),
        },
      ],
      ...(hasUi ? {} : Object.fromEntries(NEEDS_UI.map((id) => [`outtrue/${id}`, "off"]))),
    },
  },
];

export default config;
