/* eslint-disable no-restricted-syntax -- the cases quote the very classes the checks ban */
/**
 * @fluid/guardrails, the lint config that installs into other projects.
 * Run here the way a project runs it: each of its own rules catches the drift
 * and passes the fix, and every file the registry installs passes the whole
 * config, so a new app never opens with errors in code nobody wrote.
 */
import { afterAll, describe, expect, it } from "vitest";
import { ESLint, Linter } from "eslint";
import tsParser from "@typescript-eslint/parser";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checks, outtrueRules } from "@/registry/default/guardrails/checks.mjs";
import guardrails from "@/registry/default/guardrails/index.mjs";
import { STARTER_DEFAULTS } from "@/lib/starter/settings";
import { setupFiles, starterFiles } from "@/lib/starter/install";

const root = new URL("..", import.meta.url).pathname;

const config = [
  {
    files: ["**/*.tsx"],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    // Shipped files disable rules of this repo that the config doesn't carry.
    linterOptions: { reportUnusedDisableDirectives: "off" },
  },
  ...guardrails,
] as Linter.Config[];

const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: config });

async function ids(code: string, filePath = "app/page.tsx") {
  // null: the file is ignored by the config.
  const [result] = await eslint.lintText(code, { filePath: join(root, filePath) });
  // Other ids are disable comments for plugins this config doesn't load.
  return (result?.messages ?? [])
    .filter((m) => m.fatal || /^(ff|outtrue)\//.test(m.ruleId ?? ""))
    .map((m) => m.ruleId ?? `parse: ${m.message}`);
}

/** Per rule: what it reports, and what it lets through. */
const CASES: Record<string, { bad: string[]; good: string[] }> = {
  "ff/type-styles": { bad: ['<p className="text-sm" />'], good: ['<p className={typeClass("body")} />'] },
  "ff/three-weights": {
    bad: ['<p className="font-medium" />'],
    good: ['<p style={{ fontVariationSettings: fontWeights.semibold }} />'],
  },
  "ff/no-case-or-tracking": {
    bad: ['<p className="uppercase" />', '<p className="tracking-wide" />'],
    good: ['<p className="tracking-normal" />'],
  },
  "ff/two-text-colors": {
    bad: ['<p className="text-foreground/60" />', '<span className="text-blue-500" />'],
    good: ['<p className="text-muted-foreground" />', '<CheckIcon className="text-green-500" />', '<p className="text-destructive" />'],
  },
  "ff/focus-ring-token": {
    bad: ['<a className="focus-visible:ring-blue-500" />'],
    good: ['<a className="focus-visible:ring-[color:var(--focus-ring,#6B97FF)]" />'],
  },
  "ff/component-type-size": { bad: ['<Button className="text-[13px]" />'], good: ['<Button size="compact" />'] },
  "ff/accent-token": {
    bad: ['<i className="bg-[#6B97FF]" />', '<i style={{ color: "#6b97ff" }} />'],
    good: ['<i className="bg-[var(--fluid-accent,#6B97FF)]" />', '<html style={{ "--fluid-accent": "#6B97FF" }} />'],
  },
  "ff/spring-tokens": {
    bad: [
      "<motion.div transition={{ duration: 0.3 }} />",
      '<motion.div transition={{ type: "spring", stiffness: 300 }} />',
      "<motion.div exit={{ opacity: 0, transition: { duration: 0.1 } }} />",
    ],
    good: [
      "<motion.div transition={spring.fast} />",
      "<motion.div transition={{ duration: 0 }} />",
      "<motion.div transition={{ duration: 1.2, repeat: Infinity }} />",
      "<motion.div transition={{ duration: spring.fast.duration }} />",
    ],
  },
  "ff/one-hover": {
    bad: [
      '<ul>{xs.map((x) => <li key={x} className="hover:bg-hover" />)}</ul>',
      '<ul>{xs.map((x) => { return <a key={x} className={cn("p-2", "hover:bg-hover")} />; })}</ul>',
      '<ul>{xs.map((x) => <li key={x}><button className="hover:bg-hover" /></li>)}</ul>',
    ],
    good: ['<ul>{xs.map((x) => <li key={x} className="p-2" />)}</ul>', '<button className="hover:bg-hover" />'],
  },
  "ff/state-fills": {
    bad: ['<a className="hover:bg-muted" />', '<a className="hover:bg-black/5" />', '<a className="active:bg-zinc-200" />'],
    good: ['<a className="hover:bg-hover active:bg-active" />', '<a className="hover:bg-primary/90" />'],
  },
  "ff/elevated-panels": { bad: ['<div className="shadow-lg" />'], good: ['<div className="shadow-none" />', '<Elevated offset={2} />'] },
  "ff/key-cap": { bad: ["<kbd>K</kbd>"], good: ["<KeyCap>K</KeyCap>"] },
  "ff/page-reveals": { bad: ["<motion.div whileInView={{ opacity: 1 }} />"], good: ['<main className="reveal-landing" />'] },
  "ff/no-auto-size": {
    bad: ['<motion.div animate={{ height: "auto" }} />', '<motion.div animate={{ height: open ? "auto" : 0 }} />'],
    good: ["<motion.div animate={{ height: h }} />", '<motion.div initial={{ height: open ? "auto" : 0 }} animate={{ height: h }} />', '<div style={{ height: "auto" }} />'],
  },
  "ff/one-motion": { bad: [], good: ["<i />"] },
  "ff/no-slow-selectors": {
    bad: [
      '<div className="has-[[data-state=open]]:bg-hover" />',
      '<div className="has-[:hover]:bg-hover" />',
      '<div className="has-data-popup-open:bg-hover" />',
      '<div className="group-has-[a]:p-2" />',
      '<div className="[&>*+*]:mt-2" />',
      '<div className="[&_h2+*]:mt-2" />',
    ],
    good: [
      '<div className="data-open:bg-hover" />',
      '<div className="[&>*:not(:first-child)]:mt-2" />',
      '<label className="has-[:checked]:bg-active" />',
      '<div className="group-data-open:p-2" />',
    ],
  },
  "ff/shape-radius": {
    bad: [
      '<div className="rounded-lg" />',
      '<div className={cn("rounded-t-xl", x)} />',
      '<div className="focus:rounded-md" />',
    ],
    good: [
      "<div className={shape.container} />",
      '<div className="rounded-full rounded-[3px]" />',
      '<div className={cn(sharp ? "rounded-[1px]" : "rounded-xl")} />',
      '<div className={cn({ pill: "rounded-full", rounded: "rounded-md", sharp: "rounded-[1px]" }[shape.variant])} />',
    ],
  },
  "ff/touch-fields": {
    bad: ['<input className="text-[13px]" />', '<textarea className={cn("p-2", typeClass("body"))} />'],
    good: [
      '<input className={cn("text-[13px]", fieldTouchClass)} />',
      '<input className={cn(typeClass("body"), fieldTouchClass)} />',
      '<input className="text-[13px] pointer-coarse:text-[16px]" />',
      '<input className="text-[16px]" />',
    ],
  },
};

describe("the installed guardrails", () => {
  it("has a case for every rule of its own", () => {
    expect(Object.keys(CASES).sort()).toEqual(checks.map((c) => c.id).sort());
  });

  it.each(Object.entries(CASES))("%s catches the drift and passes the fix", async (id, { bad, good }) => {
    for (const jsx of bad) expect(await ids(`export default () => ${jsx};`), jsx).toContain(id);
    for (const jsx of good) expect(await ids(`export default () => ${jsx};`), jsx).not.toContain(id);
  });

  it("ff/one-motion reads imports, not JSX", async () => {
    expect(await ids('import { motion } from "framer-motion";')).toContain("ff/one-motion");
    expect(await ids('import * as m from "framer-motion/client";')).toContain("ff/one-motion");
    expect(await ids('import { motion } from "motion/react";')).toEqual([]);
  });

  it("runs every rule it names, with no typo in an outtrue id", () => {
    const { rules, plugins } = guardrails[0] as unknown as {
      rules: Record<string, string>;
      plugins: { outtrue: { rules: Record<string, unknown> } };
    };
    for (const id of outtrueRules) {
      expect(plugins.outtrue.rules[id], id).toBeDefined();
      expect(rules[`outtrue/${id}`]).toBe("error");
    }
    expect(new Set(outtrueRules).size).toBe(outtrueRules.length);
  });
});

describe("one-flavor", () => {
  const cwd = process.cwd();
  const created: string[] = [];
  afterAll(() => {
    process.chdir(cwd);
    for (const dir of created) rmSync(dir, { recursive: true, force: true });
  });

  /** The rule as a project with this components.json style gets it. */
  async function ruleFor(style: string) {
    const dir = mkdtempSync(join(tmpdir(), "ff-guardrails-"));
    created.push(dir);
    writeFileSync(join(dir, "components.json"), JSON.stringify({ style }));
    const { execFileSync } = await import("node:child_process");
    const script = `
      import { Linter } from "eslint";
      const load = ${JSON.stringify(join(root, "registry/default/guardrails/index.mjs"))};
      process.chdir(${JSON.stringify(dir)});
      const { default: config } = await import(load);
      const rule = config[0].plugins.ff.rules["one-flavor"];
      const seen = (code) => rule ? new Linter().verify(code, [{ plugins: { ff: { rules: { r: rule } } }, rules: { "ff/r": "error" } }]).length : -1;
      console.log(JSON.stringify([seen('import "@base-ui/react/menu"'), seen('import "@radix-ui/react-menu"'), seen('import "radix-ui"')]));`;
    return JSON.parse(execFileSync("node", ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8" }));
  }

  it("flags the primitive library the project isn't on", async () => {
    expect(await ruleFor("base-nova")).toEqual([0, 1, 1]);
    expect(await ruleFor("radix-nova")).toEqual([1, 0, 0]);
  });

  it("stays off when the style doesn't say", async () => {
    expect(await ruleFor("new-york")).toEqual([-1, -1, -1]);
  });
});

describe("what the registry installs passes", () => {
  const DIRS: Record<string, string> = { "registry:ui": "components/ui", "registry:lib": "lib", "registry:hook": "hooks" };
  const files = new Map<string, string>();
  const out = join(root, "public/r");
  for (const dir of ["", "base"]) {
    for (const name of readdirSync(join(out, dir)).filter((f) => f.endsWith(".json") && f !== "registry.json")) {
      const item = JSON.parse(readFileSync(join(out, dir, name), "utf8"));
      for (const f of item.files ?? []) {
        const path = f.target?.replace(/^~\//, "") || `${DIRS[f.type] ?? "components"}/${f.path.split("/").pop()}`;
        // components/ui is skipped by the config; linting it would only be slow.
        if (path.endsWith(".tsx") && !path.startsWith("components/ui/")) files.set(`${path}#${dir}`, f.content);
      }
    }
  }
  for (const f of [...starterFiles(STARTER_DEFAULTS), ...setupFiles(STARTER_DEFAULTS)]) {
    if (f.target.endsWith(".tsx")) files.set(`${f.target}#starter`, f.content);
  }

  it.each([...files.keys()])("%s", async (key) => {
    expect(await ids(files.get(key)!, key.split("#")[0])).toEqual([]);
  });
});
