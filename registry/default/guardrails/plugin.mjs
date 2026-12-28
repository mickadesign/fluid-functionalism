// What both linters run: every rule, built for this project. index.mjs hands
// it to ESLint; oxlint-ff.mjs and oxlint-outtrue.mjs hand it to Oxlint. It
// reads components.json and the folders it names, so nothing here needs
// setting up.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import outtrue from "outtrue";
import { balancedHeadings, checks, oneFlavor, oneIconSet, prettyDescriptions } from "./checks.mjs";

// The project is the one these files sit in, not the folder the linter runs
// from: in a monorepo, an editor or a script often runs from the top.
const here = dirname(fileURLToPath(import.meta.url));
const above = (dir) => {
  if (["package.json", "components.json"].some((file) => existsSync(join(dir, file)))) return dir;
  return dirname(dir) === dir ? dirname(here) : above(dirname(dir));
};
export const root = above(dirname(here));

const read = (file) => {
  try {
    return JSON.parse(readFileSync(join(root, file), "utf8"));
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
    // Radix's icons and colors aren't primitives: they go with either.
    imports: "^(@radix-ui\\x2F(?!(react-icons|colors)($|\\x2F))|radix-ui$)",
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

// Swapping pages takes a router. A project whose package.json names none has
// only plain links, so the rule that asks for one stays off.
const pkg = read("package.json");
const installed = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
const ROUTERS = /^(next|react-router(-dom)?|@tanstack\/react-router|@remix-run\/react|wouter)$/;
const routed = !installed.length || installed.some((name) => ROUTERS.test(name));

export const rules = Object.fromEntries(checks.filter((c) => routed || !c.needsRouter).map((c) => [c.id.slice(3), rule(c.name, c.message, c.selectors)]));
if (flavor) {
  const other = OTHER[flavor];
  rules["one-flavor"] = rule(oneFlavor.name, other.message, [`ImportDeclaration[source.value=/${other.imports}/]`]);
}

const src = existsSync(join(root, "src")) ? "src/" : "";
const folder = (alias, fallback) => (shadcn.aliases?.[alias] ?? fallback).replace(/^@\//, src);
export const ui = folder("ui", "@/components/ui");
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
  existsSync(join(root, lib, `icons-${set}.tsx`)),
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
export const hasUi = existsSync(join(root, ui));
export const NEEDS_UI = ["layout-only-classname", "no-reach-in-selectors"];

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

// outtrue's text-wrap reports headings and paragraphs alike. Each of ours
// keeps its half, so one can be turned off without the other.
const wrap = outtrue.rules["text-wrap"];
const wrapRule = ({ name, message }, tags) => ({
  meta: { ...wrap.meta, docs: { description: name } },
  create: (context) =>
    wrap.create(
      Object.create(context, {
        report: { value: ({ node }) => tags.test(node.name?.name) && context.report({ node, message }) },
      }),
    ),
});
rules["balanced-headings"] = wrapRule(balancedHeadings, /^h[1-6]$/);
rules["pretty-descriptions"] = wrapRule(prettyDescriptions, /^p$/);

/** What outtrue needs to know about the project. */
export const settings = { outtrue: { alias: { "@/": src }, ...(hasUi && { primitives: ui }) } };

export const files = ["**/*.{jsx,tsx}"];

/** Whether a file is in the components folder components.json names. */
export const inUi = (file) => file.startsWith(join(root, ui) + sep);

/** Installed components, the parts that come with them (the queued stack, a
 *  DataTable preset's view tabs and undo toast), and the shared files that draw
 *  what a rule points to (the one <kbd>, the one highlight). Everything else
 *  you install, like the sidebar-app block, is yours to edit, so it's
 *  checked. */
export const ignores = [
  "**/components/ui/**",
  "**/components/{fluid-hover-highlight,queued-stack,data-table-view-tabs,undo-toast}.tsx",
  "**/hooks/use-merge-split.tsx",
  "**/lib/{key-cap,icon-context,icons-*}.tsx",
];

/** Side padding makes room for an icon laid over a component's edge, and a
 *  container's padding belongs to what you put in it. */
export const layoutOnly = {
  allow: ["^p[lrse]-"],
  allowFor: Object.fromEntries(
    ["Card", "Dialog", "Sidebar"]
      .flatMap((name) => [name, `${name}Header`, `${name}Content`, `${name}Footer`])
      .concat("DropdownContent")
      .map((name) => [name, ["^p[xytb]?-", "^gap-"]]),
  ),
};

/** A rule that knows the settings above on Oxlint, where a config that others
 *  extend can't pass any on. Your own settings.outtrue still wins. */
export const told = (rule) => ({
  ...rule,
  create: (context) =>
    // oxlint.json only knows components/ui; components.json may name another.
    inUi(context.filename) ? {} : rule.create(
      Object.create(context, {
        settings: { value: { ...context.settings, outtrue: { ...settings.outtrue, ...context.settings?.outtrue } } },
      }),
    ),
});

/** oxlint.json is one fixed list, so a rule this project has no use for (no
 *  router, no flavor in components.json, no components/ui) is there and does nothing. Keeping
 *  its meta, it still takes its options. */
export const idle = (rule) => ({ meta: rule?.meta ?? { type: "suggestion", schema: [] }, create: () => ({}) });
