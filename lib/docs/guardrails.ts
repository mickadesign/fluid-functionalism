// /docs/guardrails: every lint rule the repo runs, grouped by what it
// protects, with why. FF's own checks come from lib/lint/ff-checks.mjs (the
// same objects eslint.config.mjs builds its selectors from); outtrue's from
// lib/lint/outtrue-on.mjs. tests/guardrails.test.ts asks ESLint which rules
// it actually runs and fails when this list and the config disagree, so the
// page can't promise a rule that isn't on, or hide one that is.

import { FF_CHECKS } from "@/lib/lint/ff-checks.mjs";
import { checks as INSTALLED_CHECKS, oneFlavor, oneIconSet, outtrueRules, projectRules, useInstalled } from "@/registry/default/guardrails/checks.mjs";
import type { IconName } from "@/lib/icon-context";

export type GuardrailSource = "Fluid Functionalism" | "outtrue" | "React" | "Next.js" | "TypeScript";

export interface Guardrail {
  /** The ESLint rule id, or ff/<name> for a check of our own. */
  id: string;
  /** The guideline, as a do or a don't. */
  name: string;
  why: string;
  source: GuardrailSource;
  /** Runs on the registry only: the code that ships into your project. */
  shipped?: boolean;
  /** Comes with @fluid/guardrails: it checks your code in your project. */
  installs?: boolean;
  /** Runs in your project and not on this repo. */
  projectOnly?: boolean;
}

export interface GuardrailGroup {
  title: string;
  /** An icon from the library's set (useIcon), so it follows the site's
   *  icon setting. */
  icon: IconName;
  intro: string;
  rules: Guardrail[];
  /** The same rules under subheads, for a group long enough to need them. */
  parts?: GuardrailPart[];
}

export interface GuardrailPart {
  title: string;
  intro: string;
  rules: Guardrail[];
}

/** Why lint rules, next to the pages of dos and don'ts design systems used to
 *  ship. The page and its Markdown both open with it. */
export const GUARDRAILS_WHY =
  "Design systems used to keep their dos and don’ts on documentation pages, which only work when someone reads and remembers them. A lint rule reads the code instead: it checks every change, by a person or an agent, and points at the line to fix.";

/** Every rule id that @fluid/guardrails installs. */
const INSTALLS = new Set([
  ...INSTALLED_CHECKS.map((c) => c.id),
  ...projectRules.map((r) => r.id),
  ...outtrueRules.map((id) => `outtrue/${id}`),
]);

const REPO = "https://github.com/mickadesign/fluid-functionalism";

export function guardrailUrl(rule: Pick<Guardrail, "id" | "source">): string {
  const name = rule.id.split("/").pop()!;
  switch (rule.source) {
    case "Fluid Functionalism":
      return `${REPO}/blob/main/${INSTALLS.has(rule.id) ? "registry/default/guardrails/checks.mjs" : "lib/lint/ff-checks.mjs"}`;
    case "outtrue":
      return "https://github.com/jakubkrehel/outtrue#rules";
    case "React":
      return `https://react.dev/reference/eslint-plugin-react-hooks/lints/${name}`;
    case "Next.js":
      return `https://nextjs.org/docs/messages/${name}`;
    case "TypeScript":
      return `https://typescript-eslint.io/rules/${name}`;
  }
}

const ff = (id: string): Guardrail => {
  const check = FF_CHECKS.find((c) => c.id === id);
  if (!check) throw new Error(`guardrails: no FF check "${id}" in lib/lint/ff-checks.mjs`);
  return { id, name: check.name, why: check.why, source: "Fluid Functionalism", shipped: check.scope === "registry", installs: INSTALLS.has(id) };
};
const o = (id: string, name: string, why: string): Guardrail => ({
  id: `outtrue/${id}`,
  name,
  why,
  source: "outtrue",
  installs: INSTALLS.has(`outtrue/${id}`),
});
/** Rules our own repo doesn't run: it builds both flavors and every icon set,
 *  and its docs rebuild and restyle components to show how they work. */
const project = (rule: Guardrail): Guardrail => ({ ...rule, projectOnly: true, installs: true });
const built = (rule: { id: string; name: string; why: string }) => project({ ...rule, source: "Fluid Functionalism" });

const react = (id: string, name: string, why: string): Guardrail => ({ id: `react-hooks/${id}`, name, why, source: "React", shipped: true });
const next = (id: string, name: string, why: string): Guardrail => ({ id: `@next/next/${id}`, name, why, source: "Next.js" });
const ts = (id: string, name: string, why: string): Guardrail => ({ id: `@typescript-eslint/${id}`, name, why, source: "TypeScript" });

const CODE_PARTS: GuardrailPart[] = [
  {
    title: "Components",
    intro: "Components that take exactly the props they document.",
    rules: [
      built(useInstalled),
      project(o("layout-only-classname", "Components are placed, not restyled", "A className on a component positions it; how it looks comes from its props.")),
      project(o("no-reach-in-selectors", "No styling a component’s insides", "[&_svg]:size-4 reaches past a component’s API.")),
      built(oneFlavor),
      built(oneIconSet),
      o("closed-variants", "Variants are a closed list", "variant and size are typed as their options, not any string."),
      o("classname-passthrough", "Components apply the className they accept", "Taking a prop and dropping it hides the bug."),
      o("primitive-naming", "Components are named for what they are", "Button, not PricingCardPro."),
    ],
  },
  {
    title: "React",
    intro: "The React Compiler’s rules, on every component that ships, so an install never opens with lint errors.",
    rules: [
      react("rules-of-hooks", "Hooks run in the same order every render", "No hooks inside conditions, loops or callbacks."),
      react("exhaustive-deps", "Effects list what they read", "A missing dependency means a stale value."),
      react("static-components", "Components are defined once", "One recreated every render resets its state."),
      react("purity", "Rendering is pure", "No random values, clocks or side effects while rendering."),
      react("immutability", "Props and state are never mutated", "React can’t see the change, so nothing updates."),
      react("globals", "Rendering doesn’t write globals", "Side effects belong in effects and handlers."),
      react("refs", "Refs are read outside render", "A ref read during render is a value React can’t track."),
      react("set-state-in-effect", "State isn’t set synchronously in an effect", "That renders twice for a value you could derive."),
      react("set-state-in-render", "State isn’t set during render", "That loops."),
      react("use-memo", "useMemo is used as intended", "A memo that returns nothing or has side effects is a bug."),
      react("preserve-manual-memoization", "Hand-written memoization survives the compiler", "So the compiler can optimize the component at all."),
      react("incompatible-library", "Libraries that break memoization are flagged", "So the component isn’t silently left unoptimized."),
      react("error-boundaries", "Errors are caught by boundaries", "try/catch around children catches nothing."),
      react("unsupported-syntax", "Syntax the compiler can compile", "Code it can’t read is left unoptimized."),
      react("config", "Valid compiler configuration", "A typo in the config shouldn’t pass silently."),
      react("gating", "Valid compiler gating", "Gated components need a working switch."),
    ],
  },
  {
    title: "Next.js",
    intro: "Next.js’s own rules for fonts, scripts, images and pages.",
    rules: [
      next("no-img-element", "Images go through next/image", "Smaller files, sized slots, faster first paint. Shipped components may use <img> with a reason."),
      next("google-font-display", "Google Fonts set font-display", "Text shows while the font loads."),
      next("google-font-preconnect", "Google Fonts preconnect", "The font server is reached before it’s needed."),
      next("no-page-custom-font", "Fonts load for the whole app", "Not one page at a time."),
      next("no-css-tags", "No manual stylesheet links", "Next bundles and orders CSS itself."),
      next("no-sync-scripts", "Scripts don’t block the page", "A synchronous script stops everything below it."),
      next("inline-script-id", "Inline scripts have an id", "So Next can track them across renders."),
      next("next-script-for-ga", "Analytics load through next/script", "Out of the way of the page’s first paint."),
      next("no-before-interactive-script-outside-document", "beforeInteractive scripts live in the document", "Anywhere else they don’t run first."),
      next("no-script-component-in-head", "Scripts stay out of <Head>", "next/script places itself."),
      next("no-unwanted-polyfillio", "No duplicate polyfills", "Next already ships the ones it needs."),
      next("no-html-link-for-pages", "Internal pages link with next/link", "Client-side navigation, no full reload."),
      next("no-async-client-component", "Client components aren’t async", "Only server components can await."),
      next("no-head-element", "No raw <head>", "Metadata goes through Next’s API."),
      next("no-typos", "Data functions are spelled right", "A typo in getStaticProps never runs."),
      next("no-assign-module-variable", "module isn’t reassigned", "It breaks the bundler."),
      next("no-document-import-in-page", "next/document stays in _document", "It does nothing in a page."),
      next("no-duplicate-head", "One <Head> per document", "Two fight over the same tags."),
      next("no-head-import-in-document", "next/head stays out of _document", "The document has its own Head."),
      next("no-styled-jsx-in-document", "No styled-jsx in _document", "It doesn’t render there."),
      next("no-title-in-document-head", "Titles are set per page", "Not once in the document for every page."),
    ],
  },
  {
    title: "TypeScript",
    intro: "Types that say what they mean, and exceptions that say why.",
    rules: [
      o("disable-needs-reason", "Every exception says why", "A lint disable carries its reason after two dashes, so the next reader knows if it still holds."),
      ts("no-unused-vars", "No unused code", "Shipped components allow none at all, so installs open without warnings."),
      ts("no-explicit-any", "No any", "Types document the API; any opts out of both."),
      ts("ban-ts-comment", "TypeScript errors aren’t silenced", "Or the silencing says why."),
      ts("no-unused-expressions", "Every expression does something", "One that does nothing is usually a typo."),
      ts("no-require-imports", "Imports, not require", "One module system."),
      ts("no-empty-object-type", "No accidental {} types", "{} accepts almost anything."),
      ts("no-unsafe-function-type", "No bare Function type", "Say what it takes and returns."),
      ts("no-wrapper-object-types", "Lowercase primitive types", "string, not String."),
      ts("no-array-constructor", "Arrays from literals", "new Array(3) and new Array(3, 4) mean different things."),
      ts("no-non-null-asserted-optional-chain", "No ! after ?.", "It asserts what the ?. just said might be missing."),
      ts("no-extra-non-null-assertion", "One ! at most", "Two says nothing more."),
      ts("no-duplicate-enum-values", "Enum values are unique", "Two names for one value hide a bug."),
      ts("no-misused-new", "Constructors are written as constructors", "new in an interface describes something else."),
      ts("no-namespace", "Modules, not namespaces", "The language’s own module system."),
      ts("prefer-namespace-keyword", "namespace, not module", "When a namespace is needed at all."),
      ts("no-this-alias", "No const self = this", "Arrow functions keep this."),
      ts("no-unnecessary-type-constraint", "No constraint that constrains nothing", "extends unknown is the default."),
      ts("no-unsafe-declaration-merging", "No class and interface with one name", "The merge hides missing members."),
      ts("prefer-as-const", "as const for literal types", "Not a repeated literal."),
      ts("triple-slash-reference", "Imports, not triple-slash references", "One way to pull in types."),
    ],
  },
];

export const GUARDRAIL_GROUPS: GuardrailGroup[] = [
  {
    title: "Type",
    icon: "pencil",
    intro: "5 styles, 3 weights, 2 colors. Hierarchy comes from size and weight, never from case or spacing.",
    rules: [
      ff("ff/type-styles"),
      ff("ff/three-weights"),
      ff("ff/no-case-or-tracking"),
      ff("ff/component-type-size"),
      ff("ff/registry-type-scale"),
      o("smart-punctuation", "Curly quotes and a real ellipsis", "Copy uses ’ and …, not the keyboard’s ' and three dots."),
      o("text-wrap", "Headings balance, descriptions wrap pretty", "No word left alone on the last line."),
      o("tabular-numbers", "Numbers that change keep their width", "Timers and table cells use tabular digits, so a column doesn’t shimmer as values update."),
      o("antialiased-on-root", "Font smoothing is set once, on the root", "One rendering for the whole page, not a lighter patch inside it."),
      o("font-preload-crossorigin", "Preloaded fonts are fetched once", "A font preload without crossOrigin downloads the file twice."),
    ],
  },
  {
    title: "Color",
    icon: "palette",
    intro: "Every color is a token. Text is foreground or muted, and the accent and focus ring follow the theme.",
    rules: [
      ff("ff/two-text-colors"),
      ff("ff/focus-ring-token"),
      ff("ff/accent-token"),
      ff("ff/state-fills"),
      ff("ff/no-shadcn-only-colors"),
      { ...o("semantic-tokens-only", "Roles, not palette steps", "border-neutral-400 says nothing about when to use it. A token for the role does, and follows the theme."), shipped: true },
      o("known-tokens", "Colors exist in the theme", "A typo like border-zin-500 renders nothing and fails quietly."),
      project(o("no-theme-overrides", "No one-off dark colors", "A dark: color at the call site only fixes one place. A token switches everywhere.")),
      project(o("text-contrast", "Readable contrast in both themes", "Measured with APCA in light and dark, and flagged under 55 Lc.")),
      o("dark-variant-matches-theme", "dark: follows the same switch as the theme", "Otherwise a dark: class and the dark tokens disagree about which mode you’re in."),
    ],
  },
  {
    title: "Accessibility",
    icon: "user",
    intro: "Everything a pointer can reach, a keyboard and a screen reader can reach too.",
    rules: [
      ff("ff/icon-tooltip"),
      o("visible-focus", "Focus is always visible", "A control that drops its outline draws a focus style of its own."),
      o("reveal-on-focus", "What hover reveals, focus reveals", "A copy button that appears on hover also appears when you tab to it."),
      o("no-hidden-focusable", "Nothing hidden takes focus", "A control inside aria-hidden content can’t be a tab stop."),
      o("min-hit-area", "Targets are at least 24px", "A small icon keeps its size and grows an invisible hit area."),
      o("icon-button-label", "Icon buttons have a name", "A button that shows only an icon still says what it does."),
      o("aria-label-needs-role", "Labels go on elements that can take one", "An aria-label on a plain div or span is never read."),
      o("label-in-name", "The name contains the visible text", "Voice control users say what they see."),
      o("no-redundant-aria-label", "No label that repeats the text", "The visible text already names the control."),
      o("descriptive-link-text", "Links say where they go", "Never a bare “Click here” or “Learn more”."),
      o("dialog-needs-name", "Every dialog has a name", "So a screen reader announces what just opened."),
      o("image-needs-name", "Images have a name, or none on purpose", "Meaningful images are described; decorative ones say so."),
      o("no-dangling-label", "Labels point at a real field", "A label whose htmlFor matches nothing labels nothing."),
      o("no-double-disabled", "One way to disable", "disabled and aria-disabled with the same value say it twice."),
      o("stable-live-region", "Live regions are there before they speak", "A status that mounts with its text may never be announced."),
      o("no-hidden-live-region", "Live regions hide with sr-only", "hidden or invisible silences them too."),
      o("muted-autoplay", "Autoplay is muted", "Sound never starts on its own."),
      o("pausable-video", "Looping video can be paused", "Motion that never stops needs a way to stop it."),
      o("reduced-motion-scroll", "Smooth scroll respects reduced motion", "Jumps instead of glides when the reader asks for less motion."),
    ],
  },
  {
    title: "Links and forms",
    icon: "link",
    intro: "Links that go somewhere, and forms that help you finish them.",
    rules: [
      ff("ff/touch-fields"),
      ff("ff/no-browser-popups"),
      o("link-for-navigation", "Navigation is a link", "So the address can be copied, opened in a new tab, or read before you click."),
      o("no-link-in-button-part", "Close buttons stay buttons", "A dialog’s close part rendered as a link breaks its keyboard behavior."),
      o("no-disabled-submit", "Submit stays enabled", "Pressing it explains what’s missing; a dead button explains nothing."),
      o("input-autocomplete", "Fields say what they hold", "Email, password and phone fields name their autocomplete, so password managers fill them."),
      o("no-number-input-for-codes", "Codes aren’t numbers", "One-time codes, card numbers and postcodes lose leading zeros in a number field."),
      o("no-paste-block", "Pasting always works", "Blocking paste only stops password managers."),
    ],
  },
  {
    title: "Layout and surfaces",
    icon: "scaling",
    intro: "Rows that hold their shape when the content doesn’t cooperate.",
    rules: [
      ff("ff/elevated-panels"),
      ff("ff/shape-radius"),
      ff("ff/key-cap"),
      o("no-squashed-icons", "Icons never shrink", "An icon beside long text keeps its size."),
      o("minmax-fr-tracks", "Grid columns can shrink", "minmax(0,1fr), so one long word can’t push a column wider."),
      o("overlay-fits-viewport", "Panels fit the screen", "A centered panel has a height limit and scrolls past it."),
      o("contain-overlay-scroll", "Scrolling a popup stays in the popup", "Reaching its end doesn’t scroll the page behind."),
      o("concentric-border-radius", "Nested corners are concentric", "The inner radius is the outer one minus the inset."),
      o("no-dead-variants", "No variant that can never match", "before: on an input or disabled: on a link does nothing."),
      o("no-sticky-hover", "Hover doesn’t stick after a tap", "Hover styles apply where there is a pointer to hover with."),
      o("sized-next-image", "Images load at the size they show", "A fill image gets sizes; a fixed one isn’t far larger than its slot."),
    ],
  },
  {
    title: "Motion",
    icon: "play",
    intro: "Transitions that run, cover what changes, and stand still when asked to.",
    rules: [
      ff("ff/spring-tokens"),
      ff("ff/one-hover"),
      ff("ff/page-reveals"),
      ff("ff/no-auto-size"),
      ff("ff/one-motion"),
      ff("ff/no-slow-selectors"),
      o("valid-transition-list", "Transition lists name real properties", "transition-[shadow] names a Tailwind class, so the browser ignores it."),
      o("transition-covers-change", "The transition covers what changes", "A scale change under transition-colors jumps."),
      o("no-transition-all", "Transitions name what they animate", "transition-all also animates a layout property that changes by accident."),
      o("inert-when-invisible", "Faded-out controls leave the tab order", "Opacity 0 hides a button from the eye, not from the keyboard."),
      o("no-press-when-disabled", "Disabled controls don’t press", "No scale-down on a button that won’t do anything."),
      o("unique-layout-id", "Every shared layout id is unique", "One literal layoutId on every mapped item makes them fight."),
      o("origin-from-trigger", "Popups grow from their trigger", "A menu that scales in from its center looks detached."),
      o("reduced-motion-guard", "Animations respect reduced motion", "Movement steps aside when the reader asks for less."),
      o("touch-action-on-drag", "Drags don’t scroll the page", "An element that follows a finger sets touch-action."),
      o("lazy-motion-features", "Motion loads the features it uses", "Layout and drag animations need the full feature set."),
      o("no-measure-on-animated", "Measure one element, animate another", "Sizing an element from its own measurement loops."),
      o("no-theme-switch-transition", "Switching themes doesn’t animate", "Every color on the page fading at once reads as lag."),
    ],
  },
  {
    title: "Code",
    icon: "file",
    intro: "Component APIs, React, Next.js and TypeScript: what you read when you open the source.",
    rules: CODE_PARTS.flatMap((p) => p.rules),
    parts: CODE_PARTS,
  },
];

/** outtrue rules our own code doesn't pass yet. On once the code is fixed. */
export const GUARDRAILS_NEXT: Guardrail[] = [
  o("wrapped-libraries", "Radix and Base UI come through the components", "Not imported directly in pages."),
];

export interface GuardrailsOff {
  reason: string;
  why: string;
  ids: string[];
}

/** outtrue rules that stay off, grouped by why. */
export const GUARDRAILS_OFF: GuardrailsOff[] = [
  {
    reason: "Exact values are the house style",
    why: "FF is drawn to the pixel: 13px type, 3.5px nudges, motion values in style. Banning them would trade precision for a scale.",
    ids: ["no-raw-values", "prefer-shorthand", "no-inline-style", "no-important", "no-template-classname"],
  },
  {
    reason: "Weight animates through font-variation-settings",
    why: "That’s how labels change weight without changing width, so the low-level setting is the point.",
    ids: ["no-low-level-font-settings"],
  },
  {
    reason: "Comments explain why",
    why: "The code says what. The comments hold the decisions behind it, for people and for agents.",
    ids: ["no-comments"],
  },
  {
    reason: "Left to right only, for now",
    why: "Logical properties come with right-to-left support, and FF doesn’t ship that yet.",
    ids: ["logical-properties"],
  },
  {
    reason: "compact is part of the public API",
    why: "Turning it into a size value would break every install that passes it.",
    ids: ["no-boolean-variants"],
  },
  {
    reason: "FF is the design system",
    why: "Built for apps that use one: the Base UI and Radix flavors share names on purpose, and lib/docs/components.ts is the index.",
    ids: ["no-duplicate-primitives", "index-in-sync"],
  },
  {
    reason: "Nothing to configure yet",
    why: "These report only what you list: deprecations, required parts, banned classes, import boundaries. FF has none to list.",
    ids: ["no-deprecated", "complete-composition", "restricted-classes", "scoped-imports", "dev-only-imports", "one-way-imports", "no-cross-surface-imports"],
  },
  {
    reason: "Reads one element at a time",
    why: "It flags an ellipsis whose parent already stops the wrap, the pattern every FF label uses.",
    ids: ["complete-truncation"],
  },
];

export const GUARDRAIL_RULES: Guardrail[] = GUARDRAIL_GROUPS.flatMap((g) => g.rules);
export const GUARDRAIL_COUNT = GUARDRAIL_RULES.length;
export const PROJECT_ONLY_COUNT = GUARDRAIL_RULES.filter((r) => r.projectOnly).length;
export const INSTALLS_COUNT = GUARDRAIL_RULES.filter((r) => r.installs).length;
