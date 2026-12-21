import { describe, expect, it } from "vitest";
import {
  buildInstallPrompt,
  buildPresetPrompt,
  buildStarterPrompt,
  starterSentence,
  starterCommand,
} from "@/lib/docs/install-prompt";
import { STARTER_DEFAULTS } from "@/lib/starter/settings";
import { PROMPT_ENTRIES } from "@/lib/docs/prompt-entries";
import {
  CARD_DEFAULT_CODE,
  CARD_PRESET_DEF,
} from "@/lib/preset/components";

const skillInstall = "npx skills add mickadesign/fluid-functionalism";

describe("Copy prompts", () => {
  const prompts = [
    {
      kind: "doc page",
      value: buildInstallPrompt({ slug: "card", base: "radix" }),
    },
    {
      kind: "installable playground preset",
      value: buildPresetPrompt({
        def: CARD_PRESET_DEF,
        code: CARD_DEFAULT_CODE,
        base: "radix",
      }),
    },
    {
      kind: "home page starter",
      value: buildStarterPrompt(STARTER_DEFAULTS),
    },
  ];

  // The craft ships in the skill; a brief points there instead of pasting it.
  it.each(prompts)("leaves the craft to the skill in the $kind prompt", ({ value }) => {
    expect(value).not.toContain("Craft (");
    for (const point of PROMPT_ENTRIES.card.craft ?? []) {
      expect(value).not.toContain(point);
    }
    expect(value).toContain(skillInstall);
  });

  // An agent that installed from a brief knows where to check for updates.
  it.each(prompts)("points the $kind prompt at the Markdown changelog", ({ value }) => {
    expect(value).toContain("https://www.fluidfunctionalism.com/changelog.md");
  });
});

describe("the starter Copy prompt", () => {
  const settings = { base: "radix", shape: "pill", size: "compact", icons: "phosphor", theme: "dark", accent: "blue" } as const;
  const prompt = buildStarterPrompt(settings);

  it("leads with the one command, carrying every setting in its slug", () => {
    const command = starterCommand(settings);
    expect(command).toBe(
      "npx shadcn@latest create -n my-app -t next https://www.fluidfunctionalism.com/r/starter/radix-pill-compact-phosphor-dark.json",
    );
    expect(prompt).toContain(command);
  });

  it("opens with the settings panel's sentence, then says where to change them", () => {
    expect(prompt.split("\n")[0]).toBe(
      "Start a new React app with a dark theme, blue accents, Inter headings, pill corners at compact size, Phosphor icons and fluid hover, built on Radix.",
    );
    expect(starterSentence(settings, undefined, null, "standard")).toContain("Phosphor icons and standard hover, built on Radix.");
    expect(prompt).toContain("components/providers.tsx");
  });

  it("offers the setup install for an app that already exists", () => {
    expect(prompt).toContain("https://www.fluidfunctionalism.com/r/setup/radix-pill-compact-phosphor-dark.json --overwrite");
    expect(prompt).toContain("<FluidRoot>");
  });

  it("points Base UI projects at the base/ names for later adds", () => {
    expect(buildStarterPrompt({ ...settings, base: "base" })).toContain("@fluid/base/<name>");
    expect(prompt).not.toContain("@fluid/base/");
  });

  it("follows the tone of voice: no em dashes", () => {
    expect(prompt).not.toContain("\u2014");
  });
});

describe("the starter Copy prompt's heading font", () => {
  const settings = STARTER_DEFAULTS;

  it("adds nothing for Inter", () => {
    expect(buildStarterPrompt(settings, { font: "inter", custom: null, weight: null })).toBe(buildStarterPrompt(settings));
  });

  it("sets up Geist Serif from the geist package", () => {
    const prompt = buildStarterPrompt(settings, { font: "geist-serif", custom: null, weight: null });
    expect(prompt).toContain(" blue accents, Geist Serif headings, rounded corners ");
    expect(prompt).toContain('import { GeistSerifRegular } from "geist/font/serif/regular"');
    expect(prompt).toContain("font-weight: 400 !important");
    expect(prompt).toContain("--fs-display: 32px");
    expect(prompt).not.toContain("\u2014");
  });

  it("loads a variable Google family with its axes and the picked weight", () => {
    const prompt = buildStarterPrompt(settings, {
      font: "custom",
      custom: { n: "Fraunces", a: { opsz: [9, 144], wght: [100, 900] } },
      weight: 600,
    });
    expect(prompt).toContain(" blue accents, Fraunces headings, at semibold 600 weight, rounded corners ");
    expect(prompt).toContain('{ subsets: ["latin"], axes: ["opsz"], variable: "--font-heading" }');
    expect(prompt).toContain("font-weight: 600 !important; }");
    expect(prompt).not.toContain("h1 { font-weight: 700");
  });

  it("loads only the cuts a static family needs, with Auto's role weights", () => {
    const prompt = buildStarterPrompt(settings, {
      font: "custom",
      custom: { n: "DM Mono", w: [300, 400, 500] },
      weight: null,
    });
    expect(prompt).toContain("DM Mono headings, at auto weight, rounded corners");
    expect(prompt).toContain('import { DM_Mono } from "next/font/google"');
    expect(prompt).toContain('weight: ["500"]');
    expect(prompt).toContain("font-weight: 550 !important; } and h1 { font-weight: 700 !important; }");
    expect(prompt).toContain("DM Mono draws the nearest of its weights (300, 400, 500)");
    expect(prompt).not.toContain("\u2014");
  });
});
