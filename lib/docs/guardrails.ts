// /docs/guardrails: every lint rule the repo runs, grouped by what it
// protects, with why. The page shows our own (OUR_GROUPS) and only mentions
// the open source ones; the Markdown version lists them all. FF's own checks come from lib/lint/ff-checks.mjs (the
// same objects eslint.config.mjs builds its selectors from); outtrue's from
// lib/lint/outtrue-on.mjs. tests/guardrails.test.ts asks ESLint which rules
// it actually runs and fails when this list and the config disagree, so the
// page can't promise a rule that isn't on, or hide one that is.

import { FF_CHECKS } from "@/lib/lint/ff-checks.mjs";
import { balancedHeadings, checks as INSTALLED_CHECKS, oneFlavor, oneIconSet, outtrueRules, prettyDescriptions, projectRules, useInstalled } from "@/registry/default/guardrails/checks.mjs";
import type { GuardrailIcon } from "@/lib/docs/guardrail-icons";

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
  /** Drawn on the group's card and over its section, in the site's icon
   *  setting. */
  icon: GuardrailIcon;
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

/** What lint rules are and why, next to the pages of dos and don'ts design
 *  systems used to ship. A paragraph each; the page and its Markdown both
 *  open with them. */
export const GUARDRAILS_WHY = [
  "Design systems used to keep their dos and don’ts on documentation pages, which only work when someone reads and remembers them. Here, each one is checked for you, by a tool called a linter.",
  "A linter is like a spell checker for code. It reads what’s written, points at the line that breaks a rule, and says how to fix it. It runs in the editor as you type or as a check before changes ship, and an AI agent can run it to correct its own work.",
  "Each one starts with “Always” or “Never”, because it’s true on every page and a linter can check it. It only sees the code, so it catches a font size that’s off the scale, not a layout that looks wrong. What a page should do is advice, and it lives in the skill your agent reads.",
];

/** The page ends on the skill, for the advice a linter can't check. */
export const SKILL_NEXT_TITLE = "Next, the Fluid Functionalism skill";
export const SKILL_NEXT_INTRO =
  "Guardrails catch a mistake once it’s written. The skill comes in before, and teaches your agent the calls that change from page to page.";

/** Who tells the agent what, and when: the diagram above the categories. */
export const GUIDES_INTRO = "Your agent reads 2 guides before it writes, and the guardrails check what it wrote.";
export const GUIDES = {
  agents: { title: "AGENTS.md", what: "What your project is: its commands, folders and habits.", when: "Read every time" },
  skill: { title: "Fluid Functionalism skill", href: "/docs/skill", what: "What a page should do: advice to weigh case by case.", when: "Read for interface work" },
  guardrails: { title: "Guardrails", what: "What’s always true: the rules on this page.", when: "Checked on every change", back: "Fixes what breaks a rule" },
};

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
      return `${OUTTRUE_URL}#rules`;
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
 *  and its docs rebuild and restyle components to show how they work. The 2
 *  wrapping rules are the exception: here outtrue/text-wrap covers both. */
const project = (rule: Guardrail): Guardrail => ({ ...rule, projectOnly: true, installs: true });
const built = (rule: { id: string; name: string; why: string }) => project({ ...rule, source: "Fluid Functionalism" });
/** outtrue's rules under an ff/ id: we fit them to installed components, but
 *  the check is Jakub Krehel's, so the credit is too. */
const fitted = (rule: { id: string; name: string; why: string }) => project({ ...rule, source: "outtrue" });

const react = (id: string, name: string, why: string): Guardrail => ({ id: `react-hooks/${id}`, name, why, source: "React", shipped: true });
const next = (id: string, name: string, why: string): Guardrail => ({ id: `@next/next/${id}`, name, why, source: "Next.js" });
const ts = (id: string, name: string, why: string): Guardrail => ({ id: `@typescript-eslint/${id}`, name, why, source: "TypeScript" });

const CODE_PARTS: GuardrailPart[] = [
  {
    title: "Components",
    intro: "Use, place and name components the same way on every page.",
    rules: [
      fitted(useInstalled),
      ff("ff/native-pickers"),
      built(oneFlavor),
      built(oneIconSet),
      ff("ff/icon-stroke"),
      ff("ff/no-emoji-icons"),
      project(o("layout-only-classname", "Place components, don’t restyle them", "A page decides where a button goes, not how it looks. Need a new look? Add it to the component, and every page gets it.")),
      project(o("no-reach-in-selectors", "Don’t restyle what’s inside a component", "It’s like detaching an instance: the next update to the component can break it.")),
      o("closed-variants", "Variants come from a fixed list", "Like variants in Figma: you pick from the options that exist, and a made-up one is an error."),
      o("classname-passthrough", "Components accept placement", "When a component says you can position it, it has to listen. Otherwise your spacing silently does nothing."),
      o("primitive-naming", "Name components for what they are", "“Button” can be reused anywhere. “PricingCardPro” sounds like it belongs to 1 page."),
    ],
  },
  {
    title: "React",
    intro: "They keep the screen up to date and fast. Every component we ship passes them.",
    rules: [
      react("rules-of-hooks", "Hooks run in the same order every time", "React tells them apart by their order. Skip one and the wrong value lands in the wrong place."),
      react("exhaustive-deps", "Effects list everything they use", "Miss one and the screen keeps showing an old value."),
      react("static-components", "Define a component once", "One that’s redefined on every update forgets everything: typed text, open menus, scroll position."),
      react("purity", "Same input, same screen", "Drawing the screen doesn’t roll dice or read the clock, so it never flickers between 2 results."),
      react("immutability", "Replace data, don’t edit it in place", "React only notices new data. Change the old one quietly and the screen doesn’t update."),
      react("globals", "Drawing the screen changes nothing else", "Changes happen when someone acts, not as a side effect of showing a component."),
      react("refs", "Don’t draw from values React can’t see", "React doesn’t notice when they change, so the screen can show an old one."),
      react("set-state-in-effect", "Don’t draw the screen twice", "Setting a value right after drawing makes React start again. Work it out the first time."),
      react("set-state-in-render", "Don’t change a value while drawing it", "Each change draws the screen again, which changes the value again, in a loop."),
      react("use-memo", "Only remember real results", "Remembering a result saves work. If there’s no result to keep, it’s a mistake."),
      react("preserve-manual-memoization", "Keep hand-made speedups working", "React’s compiler checks that it can keep them. If it can’t, the component is left slower."),
      react("incompatible-library", "Flag libraries that slow React down", "A few libraries don’t work with React’s automatic speedups. You’ll know which component is affected."),
      react("error-boundaries", "Catch errors where they happen", "An error inside a component needs React’s own safety net. The usual one misses it, and the page goes blank."),
      react("unsupported-syntax", "Write code React can speed up", "Some older code styles can’t be sped up automatically, so that component stays slower."),
      react("config", "Check the compiler’s settings", "A typo in the settings would turn the speedups off without telling anyone."),
      react("gating", "Check the compiler’s on/off switch", "If speedups are turned on bit by bit, the switch that controls them has to work."),
    ],
  },
  {
    title: "Next.js",
    intro: "They keep fonts, images, scripts and pages loading fast.",
    rules: [
      next("no-img-element", "Use Next.js images", "They load smaller files and hold their place, so the page doesn’t jump. Our components use a plain image, so they work outside Next.js too."),
      next("google-font-display", "Decide how text shows while fonts load", "Without it, text can stay invisible until the font arrives."),
      next("google-font-preconnect", "Connect to Google Fonts early", "Fonts start downloading sooner, so your typeface shows sooner."),
      next("no-page-custom-font", "Load fonts for the whole app", "Loaded on 1 page, a font is missing from the others."),
      next("no-css-tags", "Let Next.js load your styles", "It loads them in the right order. Added by hand, they can slow the page down."),
      next("no-sync-scripts", "Scripts don’t hold up the page", "A blocking script leaves everything below it blank until it’s done."),
      next("inline-script-id", "Give small scripts a name", "Next.js needs one to keep track of them."),
      next("next-script-for-ga", "Load analytics after the page", "Visitors see the page first. The counting can wait."),
      next("no-before-interactive-script-outside-document", "Put urgent scripts in the right file", "A script that must run first only does so from the app’s main file."),
      next("no-script-component-in-head", "Let Next.js place scripts", "Its script component finds its own spot. Inside the page head, it doesn’t work."),
      next("no-unwanted-polyfillio", "Don’t load browser fixes twice", "Next.js already includes the ones for older browsers."),
      next("no-html-link-for-pages", "Move between pages without a reload", "Next.js links swap the page in place. A plain link loads everything again."),
      next("no-async-client-component", "Interactive components don’t wait for data", "Only components that run on the server can wait. The others show a loading state."),
      next("no-head-element", "Set page details the Next.js way", "Titles and previews go through its own settings, so pages don’t overwrite each other."),
      next("no-typos", "Catch misspelled data functions", "Spelled wrong, the function never runs, and the page shows up without its data."),
      next("no-assign-module-variable", "Keep off reserved names", "The build tool already uses the name “module”. Reusing it can break the site."),
      next("no-document-import-in-page", "Keep the page shell in its file", "The shell wraps every page. Used inside 1 page, it causes errors."),
      next("no-duplicate-head", "1 page head only", "With 2, titles and settings can end up doubled or missing."),
      next("no-head-import-in-document", "Use the right page head", "Next.js has 2, 1 for pages and 1 for the shell. Mixing them up causes errors."),
      next("no-styled-jsx-in-document", "No styles in the page shell", "Styles written there may not reach the page."),
      next("no-title-in-document-head", "Every page has its own title", "Set in the shell, the same title shows in every tab."),
    ],
  },
  {
    title: "TypeScript",
    intro: "They catch mistakes while the code is being written.",
    rules: [
      o("disable-needs-reason", "Every exception says why", "Anyone can break a rule, with a note. The next person knows if the reason still holds."),
      ts("no-unused-vars", "No leftover code", "Less to read, and no warnings when you install a component."),
      ts("no-explicit-any", "Always say what kind of value it is", "“Anything goes” turns off the checks that catch mistakes before your users do."),
      ts("ban-ts-comment", "Don’t mute errors", "Fix them, or write down why it’s safe to ignore them."),
      ts("no-unused-expressions", "Every line does something", "A line that does nothing is usually a typo."),
      ts("no-require-imports", "Bring in code 1 way", "There’s an old way and a new way. Using only the new one keeps files consistent."),
      ts("no-empty-object-type", "Don’t describe a value as “empty”", "It reads like an empty object, but accepts almost anything."),
      ts("no-unsafe-function-type", "Say what a function takes and returns", "Otherwise nothing checks that it’s used the right way."),
      ts("no-wrapper-object-types", "Use the plain names for text and numbers", "The capitalized versions look the same but mean something else."),
      ts("no-array-constructor", "Write lists as lists", "The other way to make one means 2 different things, depending on what you put in it."),
      ts("no-non-null-asserted-optional-chain", "Don’t say “maybe” and “definitely” at once", "The code first says a value might be missing, then promises it’s there."),
      ts("no-extra-non-null-assertion", "Don’t promise twice", "Saying a value is there once is enough."),
      ts("no-duplicate-enum-values", "Every option has its own value", "If 2 options share one, the code can’t tell them apart."),
      ts("no-misused-new", "Describe how things are created correctly", "The wrong wording is accepted, but describes something else."),
      ts("no-namespace", "Organize code in files", "It’s how the language works today. The older way hides where things come from."),
      ts("prefer-namespace-keyword", "Use the current word for old code groups", "If one is still needed, “namespace” is less confusing than “module”."),
      ts("no-this-alias", "Don’t rename “this”", "A shorthand function already remembers where it belongs."),
      ts("no-unnecessary-type-constraint", "Don’t add limits that limit nothing", "It looks like a rule, but accepts everything."),
      ts("no-unsafe-declaration-merging", "Don’t give 2 things the same name", "They get merged, and missing parts go unnoticed."),
      ts("prefer-as-const", "Don’t write the same value twice", "Say it once and mark it as fixed."),
      ts("triple-slash-reference", "No old-style references", "Regular imports do the same job, and every file reads the same way."),
    ],
  },
];

export const GUARDRAIL_GROUPS: GuardrailGroup[] = [
  {
    title: "Type",
    icon: "type",
    intro: "Make it clear what to read first, the same way on every page.",
    rules: [
      ff("ff/type-styles"),
      ff("ff/three-weights"),
      ff("ff/no-case-or-tracking"),
      ff("ff/component-type-size"),
      ff("ff/registry-type-scale"),
      fitted(balancedHeadings),
      fitted(prettyDescriptions),
      o("smart-punctuation", "Use curly quotes and a real ellipsis", "’ and … are drawn for reading. Straight quotes and three dots are typewriter leftovers."),
      o("text-wrap", "No word left alone on the last line", "Headings break into lines of similar length, and descriptions never end on a single word."),
      o("tabular-numbers", "Changing numbers don’t wobble", "Every digit takes the same width, so timers and table columns hold still as values update."),
      o("antialiased-on-root", "Text renders the same everywhere", "Font smoothing is set once for the whole page, so no block of text looks lighter or heavier than its neighbor."),
      o("font-preload-crossorigin", "Fonts download once", "A small mistake in how a font is preloaded makes the browser fetch it twice, and text shows up later."),
    ],
  },
  {
    title: "Color",
    icon: "palette",
    intro: "Keep colors consistent and easy to read, in light and dark mode.",
    rules: [
      ff("ff/two-text-colors"),
      ff("ff/focus-ring-token"),
      ff("ff/focus-ring-room"),
      ff("ff/accent-token"),
      ff("ff/state-fills"),
      ff("ff/no-shadcn-only-colors"),
      { ...o("semantic-tokens-only", "Name colors by their job", "“Border” says where a color goes and adapts to dark mode. “Gray 400” does neither."), shipped: true },
      o("known-tokens", "Catch misspelled colors", "A typo in a color name gives no error. The color just doesn’t show."),
      project(o("no-theme-overrides", "Don’t fix dark mode one element at a time", "A patch corrects 1 spot and leaves the others wrong. Change the theme color and dark mode is right everywhere.")),
      project(o("text-contrast", "Keep text readable in light and dark", "Text that’s too faint for its background is flagged in both themes, under 55 Lc on the APCA contrast scale.")),
      o("dark-variant-matches-theme", "Dark mode has 1 switch", "With 2, half the page can turn dark while the rest stays light."),
    ],
  },
  {
    title: "Accessibility",
    icon: "user",
    intro: "What a mouse can reach, a keyboard and a screen reader can reach too.",
    rules: [
      ff("ff/field-label"),
      ff("ff/allow-zoom"),
      o("visible-focus", "Always show where the focus is", "Without a visible focus, someone using a keyboard can’t tell which control they’re on."),
      o("reveal-on-focus", "Show hover actions to keyboard users too", "If a copy button appears on hover, it also appears when you tab to it."),
      o("no-hidden-focusable", "Don’t let the keyboard land on hidden controls", "The focus disappears, and a screen reader has nothing to say."),
      o("min-hit-area", "Make every target at least 24px", "A 16px icon can stay 16px. An invisible area around it makes it easy to click or tap."),
      o("icon-button-label", "Name every icon button", "A screen reader can’t see the icon. Without a name, it only says “button”."),
      o("aria-label-needs-role", "Put hidden labels where they get read", "Screen readers skip a label on a plain box or piece of text. It works on buttons, links and fields."),
      o("label-in-name", "Hidden labels match the visible text", "Someone using voice control says the words they see. If the hidden label differs, nothing happens."),
      o("no-redundant-aria-label", "Don’t label a control twice", "If the button already says “Save”, a hidden label that repeats it is 1 more thing to keep in sync."),
      o("descriptive-link-text", "Links say where they go", "Screen readers can list a page’s links on their own. Five times “Learn more” tells nobody anything."),
      o("dialog-needs-name", "Give every dialog a title", "A screen reader reads it out when the dialog opens, so people know what just appeared."),
      o("image-needs-name", "Describe images, or mark them decorative", "A screen reader reads the description, and skips the images that are only there for looks."),
      o("no-dangling-label", "Connect every label to its field", "Clicking the label then selects the field, and a screen reader knows what to type there."),
      o("no-double-disabled", "Disable a control 1 way", "There are 2 ways to turn a button off. Using both adds nothing."),
      o("stable-live-region", "Status messages get read out loud", "“Saved” is only announced if its container was already on the page before the text arrived."),
      o("no-hidden-live-region", "Hide status messages from the eye only", "Hidden the usual way, a message meant for screen readers is hidden from them too."),
      o("muted-autoplay", "Autoplay stays silent", "A video that starts by itself starts muted. People turn the sound on."),
      o("pausable-video", "Let people pause looping video", "Movement that never stops pulls the eye away from everything around it."),
      o("reduced-motion-scroll", "Skip smooth scrolling when asked", "Some people turn on reduced motion because movement makes them sick. For them, the page jumps straight there."),
    ],
  },
  {
    title: "Navigation",
    icon: "navigation",
    intro: "Let people always know where they are, and how to get back.",
    rules: [
      ff("ff/current-page"),
      ff("ff/real-links"),
      ff("ff/no-page-reload"),
      ff("ff/real-back"),
      ff("ff/external-new-tab"),
      ff("ff/named-menus"),
      o("link-for-navigation", "Use a link to go somewhere", "People can open a link in a new tab, copy it, or see where it leads. A button does none of that."),
    ],
  },
  {
    title: "Forms and dialogs",
    icon: "pencil",
    intro: "Let people fill in forms and answer questions without surprises, on any device.",
    rules: [
      ff("ff/touch-fields"),
      ff("ff/no-browser-popups"),
      o("no-link-in-button-part", "Close buttons are real buttons", "A close button built as a link stops answering the keyboard the way people expect."),
      o("no-disabled-submit", "Keep the submit button clickable", "Pressing it can show what’s missing. A grayed-out button leaves people guessing."),
      o("input-autocomplete", "Let browsers fill in the form", "When a field says it holds an email, a password or a phone number, saved details fill in with a tap."),
      o("no-number-input-for-codes", "Codes are text, not numbers", "A number field drops the first 0 of a postcode or a one-time code."),
      o("no-paste-block", "Always allow paste", "Blocking it stops password managers, and makes people retype what they already have."),
    ],
  },
  {
    title: "Spacing",
    icon: "spacing",
    intro: "Show what belongs together, using the same few distances everywhere.",
    rules: [ff("ff/spacing-scale"), ff("ff/gap-not-margins"), ff("ff/no-negative-margins"), ff("ff/no-spacers")],
  },
  {
    title: "Layout and surfaces",
    icon: "layers",
    intro: "Make every panel, corner and button look like part of the same product.",
    rules: [
      ff("ff/elevated-panels"),
      ff("ff/shape-radius"),
      ff("ff/scroll-fade"),
      ff("ff/isolate-blends"),
      ff("ff/one-primary"),
      ff("ff/screen-height"),
      ff("ff/layers"),
      ff("ff/key-cap"),
      ff("ff/icon-tooltip"),
      o("no-squashed-icons", "Icons keep their size", "Next to a long label, an icon can get squeezed. The text gives way instead."),
      o("minmax-fr-tracks", "Long words don’t break the grid", "One long name or link can push a column wider than its share. This holds the columns in place."),
      o("overlay-fits-viewport", "Panels always fit the screen", "On a small screen, a tall dialog scrolls inside instead of running off the edge."),
      o("contain-overlay-scroll", "Scrolling a menu doesn’t move the page", "When you reach the end of a menu, the page behind it stays put."),
      o("concentric-border-radius", "Nested corners share a center", "The inner radius is the outer one minus the gap between them, so the 2 curves run parallel."),
      o("no-dead-variants", "No styles that can’t show", "Some styles have no effect where they’re written, like a disabled look on a link. You’d wait for a change that never comes."),
      o("no-sticky-hover", "No hover left behind after a tap", "On a phone, a hover color can stay on after you tap. It only runs where there’s a mouse."),
    ],
  },
  {
    title: "Motion",
    icon: "play",
    intro: "Make movement feel quick and natural, and never keep people waiting.",
    rules: [
      ff("ff/spring-tokens"),
      ff("ff/one-hover"),
      ff("ff/swap-together"),
      ff("ff/page-reveals"),
      ff("ff/no-auto-size"),
      ff("ff/one-motion"),
      o("valid-transition-list", "Transitions that really run", "Misspell what should animate and the browser ignores it. The change just snaps."),
      o("transition-covers-change", "Animate everything that changes", "If the color fades but the size isn’t included, the size jumps."),
      o("no-transition-all", "Say what should animate", "“Animate everything” also moves things you didn’t plan, like a width that changes when text loads."),
      o("inert-when-invisible", "Invisible buttons can’t be reached", "A button faded to 0% can still be clicked, or reached by keyboard. Turn it off as well."),
      o("no-press-when-disabled", "Disabled buttons don’t react", "A press effect promises that something will happen. On a disabled button, nothing does."),
      o("unique-layout-id", "1 name per moving element", "When an element glides between 2 places, it’s matched by name. Give several the same name and they jump around."),
      o("origin-from-trigger", "Menus grow from their button", "It shows where the menu came from. Growing from its own center, it looks detached."),
      o("reduced-motion-guard", "Respect reduced motion", "Some people turn it on because movement makes them sick. Big movements then step aside."),
      o("touch-action-on-drag", "Dragging doesn’t scroll the page", "On a phone, the page can move along with your finger. While you drag something, it stays still."),
      o("lazy-motion-features", "Load what your animations need", "Dragging and layout animations need the full version of Motion. With the light one, they don’t run."),
      o("no-measure-on-animated", "Don’t measure what’s moving", "A box sized from its own size keeps chasing itself. Measure the content inside and animate the box around it."),
      o("no-theme-switch-transition", "Switch themes instantly", "When every color fades at once, light to dark looks slow instead of smooth."),
    ],
  },
  {
    title: "Loading and speed",
    icon: "speed",
    intro: "Show something right away, and keep the page still while the rest arrives.",
    rules: [
      ff("ff/skeletons"),
      ff("ff/button-loading"),
      ff("ff/image-size"),
      ff("ff/icon-imports"),
      ff("ff/no-slow-selectors"),
      o("sized-next-image", "Load images at the size they show", "A small thumbnail shouldn’t download a full-width photo. Pages open faster, above all on phones."),
    ],
  },
  {
    title: "Components",
    icon: "components",
    intro: "Build every page from the same parts, so 1 change reaches them all.",
    rules: CODE_PARTS.flatMap((p) => p.rules),
    parts: CODE_PARTS,
  },
];

/** outtrue rules our own code doesn't pass yet. On once the code is fixed. */
export const GUARDRAILS_NEXT: Guardrail[] = [
  o("wrapped-libraries", "Use your components, not the library under them", "Radix and Base UI come without your styles. Your components already wrap them."),
];

export interface GuardrailsOff {
  reason: string;
  why: string;
  ids: string[];
}

/** outtrue rules that stay off, grouped by why. */
export const GUARDRAILS_OFF: GuardrailsOff[] = [
  {
    reason: "We set exact values on purpose",
    why: "FF is drawn to the pixel, like 13px text or a 3.5px nudge. This rule would round them to a scale.",
    ids: ["no-raw-values", "prefer-shorthand", "no-inline-style", "no-important", "no-template-classname"],
  },
  {
    reason: "Labels change weight without moving",
    why: "We animate the font’s weight directly so text never gets wider. This rule asks for the simpler way, which shifts it.",
    ids: ["no-low-level-font-settings"],
  },
  {
    reason: "We explain decisions in the code",
    why: "Our notes say why something is the way it is, for people and for agents.",
    ids: ["no-comments"],
  },
  {
    reason: "Left to right only, for now",
    why: "This rule prepares a layout for languages like Arabic and Hebrew. FF doesn’t support them yet.",
    ids: ["logical-properties"],
  },
  {
    reason: "Compact stays an on/off option",
    why: "Turning it into a size would break every project that already uses it.",
    ids: ["no-boolean-variants"],
  },
  {
    reason: "FF is the design system",
    why: "These rules are for apps that use one. We ship each component twice on purpose, for Radix and Base UI.",
    ids: ["no-duplicate-primitives", "index-in-sync"],
  },
  {
    reason: "Nothing to set up yet",
    why: "These rules check lists you write, like retired components or banned styles. We have none to list.",
    ids: ["no-deprecated", "complete-composition", "restricted-classes", "scoped-imports", "dev-only-imports", "one-way-imports", "no-cross-surface-imports"],
  },
  {
    reason: "It flags labels that already work",
    why: "It looks at 1 element at a time, and misses that the one around it already keeps the text on 1 line.",
    ids: ["complete-truncation"],
  },
];

export const GUARDRAIL_RULES: Guardrail[] = GUARDRAIL_GROUPS.flatMap((g) => g.rules);
export const GUARDRAIL_COUNT = GUARDRAIL_RULES.length;
export const PROJECT_ONLY_COUNT = GUARDRAIL_RULES.filter((r) => r.projectOnly).length;

const isOurs = (rule: Guardrail) => rule.source === "Fluid Functionalism";

/** The page's sections: our own rules, and no group left without one. */
export const OUR_GROUPS: Omit<GuardrailGroup, "parts">[] = GUARDRAIL_GROUPS.map(({ title, icon, intro, rules }) => ({
  title,
  icon,
  intro,
  rules: rules.filter(isOurs),
})).filter((g) => g.rules.length > 0);

export const OUR_RULES: Guardrail[] = OUR_GROUPS.flatMap((g) => g.rules);

/** Everyone else's rules, by the same groups, for the Markdown version. */
export const OPEN_SOURCE_GROUPS: GuardrailPart[] = GUARDRAIL_GROUPS.flatMap(
  (g) => g.parts ?? [{ title: g.title, intro: "", rules: g.rules }],
)
  .map((p) => ({ ...p, rules: p.rules.filter((r) => !isOurs(r)) }))
  .filter((p) => p.rules.length > 0);

export const OUTTRUE_URL = "https://github.com/jakubkrehel/outtrue";

export const BEST_PRACTICES_TITLE = "Best practices";
export const BEST_PRACTICES_INTRO =
  "The rules above are my opinions on design. These are other people’s, with full credit to them. The free ones are lint rules. The paid ones are for you to learn from.";

/** Where to go past our own rules: other people's lint rules, then what they
 *  teach. For the end of the page. */
export const BEST_PRACTICES: { id: string; title: (string | { label: string; href: string })[]; price: "Free" | "Paid"; why: string }[] = [
  {
    id: "outtrue",
    title: [{ label: "outtrue", href: `${OUTTRUE_URL}#rules` }, ", by ", { label: "Jakub Krehel", href: "https://jakub.kr" }],
    price: "Free",
    why: `${GUARDRAIL_RULES.filter((r) => r.source === "outtrue" && r.installs).length} rules that install with mine. They cover what any good interface needs: targets you can tap, a focus you can see, forms browsers can fill in, and motion that stops when people ask.`,
  },
  {
    id: "react-typescript",
    title: [
      { label: "React", href: "https://react.dev/reference/eslint-plugin-react-hooks" },
      " and ",
      { label: "TypeScript", href: "https://typescript-eslint.io/rules" },
    ],
    price: "Free",
    why: "The rules published for each, which catch bugs before you see them. The components pass them. They don’t install with mine, since most starters, like Vite and Next.js, set some of them up for you.",
  },
  {
    id: "interface-craft",
    title: [{ label: "Interface Craft", href: "https://www.interfacecraft.dev/" }, ", by Josh Puckett"],
    price: "Paid",
    why: "A library of articles, walkthroughs and tools on designing interfaces with care. Go there to train your eye for what no linter can check.",
  },
  {
    id: "ai-for-ui",
    title: [{ label: "AI for UI", href: "https://aiforui.dev/" }, ", by Emil Kowalski"],
    price: "Paid",
    why: "A course on steering an agent toward the interface you have in mind, and on spotting what it gets wrong.",
  },
];

const NUMBERS = new Map(OUR_RULES.map((r, i) => [r.id, i + 1]));

/** One of our rules' number, counted down the page from 1; undefined for the
 *  open source ones. It is a place on the page, not an id: a rule added above
 *  moves the ones under it. */
export const guardrailNumber = (id: string): number | undefined => NUMBERS.get(id);

/** One request from start to finish, above the diagram. `slip` is the mistake the
 *  guardrails catch. A function, since it quotes a rule by its number. */
/** Opens the second half of the page: the rules, after how they work. */
export const RULES_TITLE = "Fluid Functionalism lint rules";
export const REQUEST_TITLE = "Simple prompt example";
export function requestSteps(): { who: string; quote?: string; text?: string; slip?: string; accent?: boolean }[] {
  const rule = OUR_RULES.find((r) => r.id === "ff/type-styles")!;
  return [
    { who: "You", quote: "“Add a billing page.”" },
    { who: GUIDES.agents.title, text: "Pages live in the app folder, and prices come from Stripe." },
    { who: GUIDES.skill.title, text: "A page should have 1 main button. Here, that’s “Change plan”." },
    { who: "Your agent", text: "Writes the page, with the price at", slip: "13.5px" },
    { who: GUIDES.guardrails.title, quote: `#${guardrailNumber(rule.id)} ${rule.name}.`, text: "Your agent switches the price to body, 13px.", accent: true },
    { who: "You", text: "Get a page that follows the rules, and judge how it feels." },
  ];
}
