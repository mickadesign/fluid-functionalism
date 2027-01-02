// Generates skills/fluid-functionalism/references/craft.md from the craft
// arrays in lib/docs/prompt-entries.ts. The skill is the one place the craft
// ships: Copy-prompt briefs carry install, usage, and props, and point here.
// Run after editing any craft entry:  node scripts/build-skill-craft.mjs
// tests/skill-craft.test.mjs regenerates to a temp path (--out <path>) and
// fails the build when the committed file has drifted.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC = new URL("../lib/docs/prompt-entries.ts", import.meta.url);
const outFlag = process.argv.indexOf("--out");
const OUT =
  outFlag !== -1
    ? process.argv[outFlag + 1]
    : fileURLToPath(
        new URL("../skills/fluid-functionalism/references/craft.md", import.meta.url),
      );

// Section order: the systems first (one adopted system lifts every
// surface), then components alphabetically. Display names match the docs.
export const SYSTEMS = [
  ["motion", "Motion (springs)"],
  ["fluid-hover", "Fluid Hover (use-fluid-hover)"],
  ["surfaces", "Surfaces (elevated)"],
  ["sizes", "Sizes (size-context)"],
  ["typography", "Typography (type-scale, typography)"],
  ["scrollbars", "Scrollbars (scroll-area)"],
  ["reveal", "Reveal (reveal)"],
  ["icons", "Icons (icons-fluid)"],
  ["guardrails", "Guardrails (guardrails)"],
];
export const COMPONENTS = [
  ["accordion", "Accordion"],
  ["ask-user-questions", "AskUserQuestions"],
  ["autocomplete", "Autocomplete"],
  ["badge", "Badge"],
  ["banner", "Banner"],
  ["breadcrumb", "Breadcrumb"],
  ["button", "Button"],
  ["calendar", "Calendar"],
  ["card", "Card"],
  ["carousel-dots", "CarouselDots"],
  ["chat-message", "ChatMessage"],
  ["checkbox", "Checkbox"],
  ["checkbox-group", "CheckboxGroup"],
  ["code-block", "CodeBlock"],
  ["color-picker", "ColorPicker"],
  ["combobox", "Combobox"],
  ["command-menu", "CommandMenu"],
  ["context-menu", "ContextMenu"],
  ["data-table", "DataTable"],
  ["date-picker", "DatePicker"],
  ["dialog", "Dialog"],
  ["dropdown", "Dropdown"],
  ["field", "Field"],
  ["input", "Input"],
  ["input-copy", "InputCopy"],
  ["input-group", "InputGroup"],
  ["input-message", "InputMessage"],
  ["kbd", "Kbd"],
  ["music-player", "MusicPlayer"],
  ["number-field", "NumberField"],
  ["radio-group", "RadioGroup"],
  ["select", "Select"],
  ["sidebar", "Sidebar"],
  ["slider", "Slider"],
  ["switch", "Switch"],
  ["table", "Table"],
  ["table-of-contents", "TableOfContents"],
  ["tabs", "Tabs"],
  ["textarea", "Textarea"],
  ["thinking-indicator", "ThinkingIndicator"],
  ["thinking-steps", "ThinkingSteps"],
  ["toolbar", "Toolbar"],
  ["tooltip", "Tooltip"],
];
export const BLOCKS = [
  ["queued-stack", "Queued message stack (queued-stack)"],
  ["sidebar-app", "App Sidebar (sidebar-app)"],
  ["dialog-sidebar", "Settings Dialog (dialog-sidebar)"],
];

const src = readFileSync(SRC, "utf8");

function craftOf(slug) {
  const entry = new RegExp(
    `^  ("?)${slug}\\1: \\{\\n    craft: \\[\\n((?:      ".*",\\n)+)    \\],`,
    "m",
  ).exec(src);
  if (!entry) throw new Error(`no craft array found for "${slug}"`);
  return entry[2]
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line.trim().replace(/,$/, "")));
}

const lines = [
  "# Fluid Functionalism — per-component craft",
  "",
  "<!-- GENERATED from lib/docs/prompt-entries.ts by scripts/build-skill-craft.mjs.",
  "     Do not edit by hand: change the craft entry there and regenerate. -->",
  "",
  "The interaction-design decisions built into each component and system —",
  "exact behaviors, exact values, and the why. Read the relevant section",
  "before composing with, wrapping, extending, or imitating that component:",
  "these are constraints to compose around, not suggestions. The installed",
  "source (and its comments) remains the final word; the live demos are at",
  "`https://www.fluidfunctionalism.com/docs/<slug>`.",
  "",
  "Systems first — their craft applies across every component below.",
  "",
  "## Contents",
  "",
];
for (const [slug, name] of [...SYSTEMS, ...COMPONENTS, ...BLOCKS]) {
  lines.push(`- [${name}](#${slug})`);
}
for (const [group, list] of [
  ["# Systems", SYSTEMS],
  ["# Components", COMPONENTS],
  ["# Blocks", BLOCKS],
]) {
  lines.push("", group);
  for (const [slug, name] of list) {
    // GFM/CommonMark do not support Pandoc-style `{#id}` heading attributes.
    // Emit a real HTML anchor so the generated contents links work anywhere
    // the skill reference is rendered, including GitHub.
    lines.push("", `<a id="${slug}"></a>`, `## ${name}`, "");
    // An entry starting "### " is a subheading: long sections (DataTable)
    // group their bullets by topic so a reader finds the part they need,
    // each with its own anchor and an index line under the section title.
    const craft = craftOf(slug);
    const anchor = (title) =>
      `${slug}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    const subheads = craft.filter((b) => b.startsWith("### ")).map((b) => b.slice(4));
    if (subheads.length) {
      lines.push(subheads.map((t) => `[${t}](#${anchor(t)})`).join(" · "));
    }
    for (const bullet of craft) {
      if (bullet.startsWith("### ")) {
        lines.push("", `<a id="${anchor(bullet.slice(4))}"></a>`, bullet, "");
      } else lines.push(`- ${bullet}`);
    }
  }
}
lines.push("");

/** Every section this reference renders, in order. tests/skill-craft.test.mjs
 *  asserts it covers every doc page: a component added to app/docs and to
 *  prompt-entries.ts but not to the lists above would otherwise be missing
 *  from craft.md while both other checks still passed. Blocks are in here
 *  too, and deliberately have no doc page of their own. */
export const SECTIONS = [...SYSTEMS, ...COMPONENTS, ...BLOCKS];

// Only write when run as a script. The test imports SECTIONS, and an import
// that rewrote craft.md would repair drift before the drift check could see it.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(OUT, lines.join("\n"));
  console.log(`wrote ${SECTIONS.length} sections to`, OUT);
}
