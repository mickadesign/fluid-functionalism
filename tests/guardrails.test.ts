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
import { OUTTRUE_ON } from "@/lib/lint/outtrue-on.mjs";
import { GUARDRAIL_RULES, GUARDRAILS_NEXT, GUARDRAILS_OFF } from "@/lib/docs/guardrails";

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
    const listed = GUARDRAIL_RULES.filter((r) => r.source !== "Fluid Functionalism").map((r) => r.id);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...running].sort());

    // A rule marked as shipped-only runs on the registry and not on the site.
    for (const rule of GUARDRAIL_RULES.filter((r) => r.shipped && r.source !== "Fluid Functionalism")) {
      expect(shipped.has(rule.id), rule.id).toBe(true);
      expect(site.has(rule.id), rule.id).toBe(false);
    }
  });

  it("lists every FF check once, with the scope it runs in", () => {
    const listed = GUARDRAIL_RULES.filter((r) => r.source === "Fluid Functionalism");
    expect(listed.map((r) => r.id).sort()).toEqual(FF_CHECKS.map((c) => c.id).sort());
    for (const rule of listed) {
      const check = FF_CHECKS.find((c) => c.id === rule.id)!;
      expect(Boolean(rule.shipped), rule.id).toBe(check.scope === "registry");
      expect(check.selectors.length, rule.id).toBeGreaterThan(0);
    }
  });

  it("accounts for every outtrue rule once: on, next, or off with a reason", () => {
    const on = GUARDRAIL_RULES.filter((r) => r.source === "outtrue").map((r) => r.id.replace("outtrue/", ""));
    const next = GUARDRAILS_NEXT.map((r) => r.id.replace("outtrue/", ""));
    const off = GUARDRAILS_OFF.flatMap((g) => g.ids);
    expect([...on].sort()).toEqual([...OUTTRUE_ON].sort());
    const all = [...on, ...next, ...off];
    expect(new Set(all).size).toBe(all.length);
    expect(all.sort()).toEqual(Object.keys(outtrue.rules).sort());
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
