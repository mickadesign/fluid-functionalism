/**
 * /docs/guardrails lists every lint rule the repo runs. This asks ESLint
 * which rules it actually runs on a shipped component and on a site page, and
 * fails when the page's list (lib/docs/guardrails.ts) and the config
 * disagree: a rule the page promises that isn't on, or one that's on and
 * missing from the page. Every outtrue rule is also accounted for once: on,
 * next, or off with a reason.
 */
import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";
import outtrue from "outtrue";
import { FF_CHECKS } from "@/lib/lint/ff-checks.mjs";
import { OUTTRUE_ON, OUTTRUE_SHIPPED } from "@/lib/lint/outtrue-on.mjs";
import { checks, projectRules, outtrueRules } from "@/registry/default/guardrails/checks.mjs";
import { GUARDRAIL_RULES, GUARDRAILS_NEXT, GUARDRAILS_OFF, OPEN_SOURCE_GROUPS, OUR_RULES, guardrailNumber } from "@/lib/docs/guardrails";
import { systemList } from "@/lib/docs/components";
import { GUARDRAIL_VISUAL_IDS } from "@/lib/docs/guardrail-visual-ids";
import { GUARDRAIL_EXAMPLES } from "@/lib/docs/guardrail-examples";

const root = new URL("..", import.meta.url).pathname;

async function enabledRules(file: string): Promise<Set<string>> {
  const eslint = new ESLint({ cwd: root });
  const config = await eslint.calculateConfigForFile(file);
  return new Set(
    Object.entries(config.rules ?? {})
      .filter(([, value]) => {
        const severity = Array.isArray(value) ? value[0] : value;
        return severity !== 0 && severity !== "off";
      })
      .map(([id]) => id),
  );
}

describe("guardrails page", () => {
  it("lists exactly the rules ESLint runs", async () => {
    const shipped = await enabledRules("registry/default/button.tsx");
    const site = await enabledRules("app/page.tsx");
    const running = new Set([...shipped, ...site]);
    // FF's own checks run as one no-restricted-syntax rule; the page lists
    // them one by one (checked below).
    running.delete("no-restricted-syntax");
    const listed = GUARDRAIL_RULES.filter((r) => r.source !== "Fluid Functionalism" && !r.projectOnly).map((r) => r.id);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...running].sort());

    // A rule marked as shipped-only runs on the registry and not on the site.
    for (const rule of GUARDRAIL_RULES.filter((r) => r.shipped && r.source !== "Fluid Functionalism")) {
      expect(shipped.has(rule.id), rule.id).toBe(true);
      expect(site.has(rule.id), rule.id).toBe(false);
    }
  });

  it("lists every FF check once, with the scope it runs in", () => {
    // The rest run in an installed project only.
    const ours = GUARDRAIL_RULES.filter((r) => r.source === "Fluid Functionalism");
    // The ones we fitted from outtrue are credited to it.
    expect(GUARDRAIL_RULES.filter((r) => r.projectOnly && r.id.startsWith("ff/")).map((r) => r.id).sort()).toEqual(projectRules.map((r) => r.id).sort());
    const listed = ours.filter((r) => !r.projectOnly);
    expect(listed.map((r) => r.id).sort()).toEqual(FF_CHECKS.map((c) => c.id).sort());
    for (const rule of listed) {
      const check = FF_CHECKS.find((c) => c.id === rule.id)!;
      expect(Boolean(rule.shipped), rule.id).toBe(check.scope === "registry");
      expect(check.selectors.length, rule.id).toBeGreaterThan(0);
    }
  });

  it("marks exactly the rules @fluid/guardrails installs", () => {
    const marked = GUARDRAIL_RULES.filter((r) => r.installs).map((r) => r.id);
    const installed = [...checks.map((c) => c.id), ...projectRules.map((r) => r.id), ...outtrueRules.map((id) => `outtrue/${id}`)];
    expect(marked.sort()).toEqual(installed.sort());
  });

  it("counts them right in the install note", () => {
    const mine = OUR_RULES.filter((r) => r.installs).length;
    const all = GUARDRAIL_RULES.filter((r) => r.installs).length;
    const note = systemList.find((s) => s.slug === "guardrails")!.installNote;
    expect(note).toContain(`Adds ${all} rules`);
    expect(note).toContain(`${mine} from this page and ${all - mine} open source ones. The other ${OUR_RULES.length - mine} check`);
  });

  it("accounts for every outtrue rule once: on, next, or off with a reason", () => {
    const ids = (projectOnly: boolean) =>
      GUARDRAIL_RULES.filter((r) => r.id.startsWith("outtrue/") && Boolean(r.projectOnly) === projectOnly).map((r) => r.id.replace("outtrue/", ""));
    const on = ids(false);
    const next = GUARDRAILS_NEXT.map((r) => r.id.replace("outtrue/", ""));
    const off = GUARDRAILS_OFF.flatMap((g) => g.ids);
    expect([...on].sort()).toEqual([...OUTTRUE_ON, ...OUTTRUE_SHIPPED].sort());
    // ff/use-installed is no-rebuilt-primitives with one exception.
    const all = [...on, ...ids(true), "no-rebuilt-primitives", ...next, ...off];
    expect(new Set(all).size).toBe(all.length);
    expect(all.sort()).toEqual(Object.keys(outtrue.rules).sort());
  });

  it("shows every one of our own rules, and only those, numbered from 1", () => {
    const ours = GUARDRAIL_RULES.filter((r) => r.source === "Fluid Functionalism").map((r) => r.id);
    expect(OUR_RULES.map((r) => r.id).sort()).toEqual([...ours].sort());
    expect(OUR_RULES.map((r) => guardrailNumber(r.id))).toEqual(OUR_RULES.map((_, i) => i + 1));
    expect(GUARDRAIL_VISUAL_IDS.filter((id) => !ours.includes(id))).toEqual([]);
    // The rest reach agents through the Markdown version.
    const others = OPEN_SOURCE_GROUPS.flatMap((g) => g.rules);
    expect(ours.length + others.length).toBe(GUARDRAIL_RULES.length);
  });

  it("shows a before and after for every rule on the page", () => {
    const listed = [...GUARDRAIL_RULES, ...GUARDRAILS_NEXT].map((r) => r.id);
    expect(Object.keys(GUARDRAIL_EXAMPLES).sort()).toEqual([...listed].sort());
    for (const id of listed) {
      const lines = GUARDRAIL_EXAMPLES[id].diff.split("\n");
      expect(lines.some((l) => l.startsWith("- ")), `${id} has no - line`).toBe(true);
      expect(lines.some((l) => l.startsWith("+ ")), `${id} has no + line`).toBe(true);
      expect(lines.every((l) => /^[-+ ] /.test(l)), `${id}: every line starts with "- ", "+ " or two spaces`).toBe(true);
    }
  });

  it("writes copy the way the site does", () => {
    const copy = [
      ...GUARDRAIL_RULES,
      ...GUARDRAILS_NEXT,
      ...GUARDRAILS_OFF.map((g) => ({ name: g.reason, why: g.why })),
    ].flatMap((r) => [r.name, r.why]);
    for (const line of copy) {
      expect(line, line).not.toMatch(/\u2014/);
      expect(line, line).not.toMatch(/\.\.\./);
      expect(line.trim().length, line).toBeGreaterThan(0);
    }
  });
});
