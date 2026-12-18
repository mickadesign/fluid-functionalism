// Fluid Functionalism's own lint checks: the dos and don'ts of the system,
// written once. eslint.config.mjs turns them into no-restricted-syntax
// selectors, and /docs/guardrails lists them by `name` and `why`, so the page
// shows exactly what the linter runs (tests/guardrails.test.ts holds both to
// this list).

// Tailwind utilities reserved for the canonical-shadcn theme on /compare.
// See app/compare/shadcn-theme.css. These render as transparent outside
// `.shadcn-theme`; this rule blocks accidental use in FF components.
const SHADCN_RESERVED_MESSAGE =
  "Tailwind utility reserved for /compare's shadcn theme. Use FF tokens (bg-foreground, bg-card, bg-accent, bg-destructive, text-foreground, etc.) instead.";
const SHADCN_RESERVED_REGEX =
  "\\b(bg|text|border|ring|hover:bg|hover:text|focus-visible:ring|focus:ring)-(primary|secondary|popover|primary-foreground|secondary-foreground|popover-foreground|destructive-foreground)(\\/[0-9]+)?\\b";

// Focus indicators must ride the --focus-ring token so every click area
// shows the same ring (see the @layer base :focus-visible fallback in
// app/globals.css). This catches color-bearing ring/outline/border utilities
// under focus variants that bypass the token: palette colors, white/black,
// and arbitrary values that aren't var(--focus-ring) — including the raw
// hex, which must go through the token form to stay themeable.
const FOCUS_PALETTE =
  "(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]{2,3}";
const FOCUS_RING_REGEX = `\\bfocus(?:-visible|-within)?:(?:ring|outline|border)-(?:${FOCUS_PALETTE}|white|black|\\[(?!color:var\\(--focus-ring|var\\(--focus-ring))`;
const FOCUS_RING_MESSAGE =
  "Focus indicators must use the --focus-ring token — e.g. focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)].";

// A component owns its type: size comes from the ladder — a `size` prop, or
// the surrounding SizeProvider (see /docs/sizes). Overriding that with a raw
// px in className freezes one step of the ladder, so the text stops
// responding when the site size changes. Site chrome has the type-scale
// roles for this — text-site-display / -title / -subtitle / -body /
// -caption / -micro, generated into app/globals.css — and a component that
// genuinely wants a different step takes `size`.
//
// Deliberately scoped to className on FF components, not to every element:
// previews that mimic a component's internals with plain divs legitimately
// repeat the same px the component itself uses.
const FF_COMPONENT_REGEX =
  "^(Accordion|AskUser|Badge|Button|Card|Chat|Checkbox|Color|Dialog|Dropdown|Elevated|Input|Menu|Nav|Radio|Scroll|Select|Sidebar|Slider|Switch|Table|Tabs|Thinking|Tooltip)";
const HARDCODED_TYPE_REGEX = "\\btext-\\[[0-9]";
const HARDCODED_TYPE_MESSAGE =
  "Hardcoded font size on a component. Type follows the size ladder: pass `size`, or use a site type-scale role (text-site-caption / -body / -subtitle / -title / -display / -micro) so it tracks the site size step.";

// Inside the registry every size and leading comes from the type scale
// (/docs/typography): typeClass(role, variant), sizeClasses.type.<role>, or
// the literal role class with its var(--fs-*) / var(--lh-*) fallback. A raw
// text-[13px] or leading-[18px] is drift the scale can't reach, and a bare
// text-caption (or site-only text-site-caption) breaks in installs: stock
// tailwind-merge takes it for a color and drops it inside cn().
// The bare role class is caught behind a variant (`sm:`, `hover:`), an
// important `!`, or with a `/leading` modifier; `\x2F` is the slash, which
// would end the selector's regex literal.
// One raw size passes: `pointer-coarse:text-[16px]`, the `fieldTouchClass`
// editable fields add. iOS Safari zooms the page into a focused field set
// under 16px, so touch screens get 16px whatever the role. That floor is the
// platform's, not a step of the scale; any other size behind
// `pointer-coarse:` is still caught, and so is a line height written into it
// (`pointer-coarse:text-[16px]/[24px]`).
const REGISTRY_TYPE_REGEX = "(?<!pointer-coarse:)\\btext-\\[[0-9]|pointer-coarse:text-\\[(?!16px\\](?!\\x2F))[0-9]|\\bleading-\\[(?!var\\(--lh-)|(?:^|[\\s:!])text-(?:site-)?(?:display|title|subtitle|body|caption|micro)(?:-compact)?(?:[\\s!\\x2F]|$)";
const REGISTRY_TYPE_MESSAGE =
  "Registry type comes from the type scale: typeClass(role, variant) or sizeClasses.type.<role> from @/lib/size-context, not a raw text-[Npx], leading-[…], or bare text-<role> class.";

// Text uses 3 weights: fontWeights.normal, fontWeights.semibold, and
// fontWeights.bold for the display style, through fontVariationSettings so
// each carries its optical size. Bans other raw 'wght' values and Tailwind
// weight utilities (font-normal is regular, so it passes).
const WEIGHT_MESSAGE =
  "Text uses 3 weights: fontWeights.normal for text, fontWeights.semibold for headings and selected items, fontWeights.bold for the display style (via fontVariationSettings).";
const RAW_WGHT_REGEX = "'wght' (?!400|550|700)[0-9]";
const TW_WEIGHT_REGEX = "(^|[\\s:!])font-(thin|extralight|light|medium|semibold|bold|extrabold|black)($|[\\s!])";

// Hierarchy comes from size and weight: no uppercase, no letter-spacing
// (tracking-normal is a reset, so it passes). And text uses 2 colors,
// foreground and muted (text-background on dark fills), never an opacity
// step of them. Scoped to class strings, so prose naming a class is fine;
// \x2F is the slash, which would end the selector's regex literal.
const CASE_TRACKING_REGEX = "(^|[\\s:!])(uppercase($|[\\s!])|tracking-(?!normal)[a-z0-9\\[])";
const CASE_TRACKING_MESSAGE = "Hierarchy comes from size and weight: no uppercase, no letter-spacing.";
const FADED_TEXT_REGEX = "(^|[\\s:!])text-(muted-foreground|foreground|background)\\x2F[0-9]";
const FADED_TEXT_MESSAGE =
  "Text uses 2 colors: text-foreground or text-muted-foreground (text-background on dark fills), not an opacity step of them.";
// 5 styles, from page titles to captions (/docs/typography): site chrome
// takes the text-site-* roles, the registry the type scale. Tailwind's own
// size ramp (text-xs to text-9xl) sits outside both. \x2F is the slash.
const TW_SIZE_REGEX = "(^|[\\s:!])text-(xs|sm|base|lg|xl|[2-9]xl)($|[\\s!\\x2F])";
const TW_SIZE_MESSAGE =
  "Type comes from the 5 styles (/docs/typography): text-site-display / -title / -subtitle / -body / -caption on the site, typeClass(role) in the registry, not Tailwind's text-xs to text-9xl.";
// 2 text colors: a text element is foreground or muted (text-background on
// dark fills). Scoped to elements that hold text, so a colored icon (an svg,
// a lucide component, a status glyph) keeps its hue.
const TEXT_ELEMENT_REGEX = "^(p|span|h[1-6]|label|li|td|th|dt|dd|time|small|strong|em|blockquote|figcaption|kbd)$";
const TEXT_COLOR_REGEX = `(^|[\\s:!])text-(${FOCUS_PALETTE}|white|black|\\[(#|rgb|hsl|oklch))`;
const TEXT_COLOR_MESSAGE =
  "Text uses 2 colors (/docs/typography): text-foreground or text-muted-foreground, text-background on dark fills. Color an icon, not the words.";
const CLASS_SCOPES = [
  'JSXAttribute[name.name="className"]',
  "CallExpression[callee.name=/^(cn|cva|clsx)$/]",
];
const classRules = (regex, message) =>
  CLASS_SCOPES.flatMap((scope) => [
    { selector: `${scope} Literal[value=/${regex}/]`, message },
    { selector: `${scope} TemplateElement[value.raw=/${regex}/]`, message },
  ]);

// The accent (#6B97FF by default) comes from --fluid-accent, so a visitor's
// or an app's accent reaches every component. The raw hex is allowed only as
// the literal fallback of var(--fluid-accent, …) or var(--focus-ring, …),
// which keeps an installed component standalone without the token. Derive
// shades in place: color-mix(in oklab, var(--fluid-accent, #6B97FF), black 8%).
const RAW_ACCENT_REGEX = "(?<!(?:focus-ring|fluid-accent), ?)#6[bB]97[fF][fF]";
const RAW_ACCENT_MESSAGE =
  "The accent comes from the token: var(--fluid-accent, #6B97FF) (or var(--focus-ring, #6B97FF) for focus rings), with color-mix() for shades, never the raw hex.";


/** Where a check runs: "site" is every .ts/.tsx file outside the shadcn
 *  originals and /compare, registry included; "registry" is registry/** only. */
const byClassName = (regex, message) => classRules(regex, message);
const anywhere = (regex, message) => [
  { selector: `Literal[value=/${regex}/]`, message },
  { selector: `TemplateElement[value.raw=/${regex}/]`, message },
];
const onElements = (elements, regex, message) => [
  {
    selector: `JSXOpeningElement[name.name=/${elements}/] > JSXAttribute[name.name="className"] Literal[value=/${regex}/]`,
    message,
  },
  {
    selector: `JSXOpeningElement[name.name=/${elements}/] > JSXAttribute[name.name="className"] TemplateElement[value.raw=/${regex}/]`,
    message,
  },
];

/** @typedef {{ id: string, name: string, why: string, scope: "site" | "registry", selectors: Array<{ selector: string, message: string }> }} FFCheck */

/** @type {FFCheck[]} */
export const FF_CHECKS = [
  {
    id: "ff/type-styles",
    name: "Type comes from the 5 styles",
    why: "Tailwind’s text-xs to text-9xl sit outside the scale, so a size picked from there drifts from every other page.",
    scope: "site",
    selectors: byClassName(TW_SIZE_REGEX, TW_SIZE_MESSAGE),
  },
  {
    id: "ff/three-weights",
    name: "Text uses 3 weights",
    why: "Normal for text, semibold for headings and selected items, bold for display. A fourth weight is a fourth voice.",
    scope: "site",
    selectors: [
      ...anywhere(RAW_WGHT_REGEX, WEIGHT_MESSAGE),
      ...anywhere(TW_WEIGHT_REGEX, WEIGHT_MESSAGE),
    ],
  },
  {
    id: "ff/no-case-or-tracking",
    name: "No uppercase, no letter-spacing",
    why: "Hierarchy comes from size and weight, so labels read the same in every component.",
    scope: "site",
    selectors: byClassName(CASE_TRACKING_REGEX, CASE_TRACKING_MESSAGE),
  },
  {
    id: "ff/two-text-colors",
    name: "Text is foreground or muted",
    why: "No opacity steps of either, and no hue on words. Color the icon, not the text.",
    scope: "site",
    selectors: [
      ...byClassName(FADED_TEXT_REGEX, FADED_TEXT_MESSAGE),
      ...onElements(TEXT_ELEMENT_REGEX, TEXT_COLOR_REGEX, TEXT_COLOR_MESSAGE),
    ],
  },
  {
    id: "ff/focus-ring-token",
    name: "Focus rings use --focus-ring",
    why: "Every control shows the same ring, and it follows the theme.",
    scope: "site",
    selectors: anywhere(FOCUS_RING_REGEX, FOCUS_RING_MESSAGE),
  },
  {
    id: "ff/no-shadcn-only-colors",
    name: "No shadcn-only color classes",
    why: "bg-primary and its family exist only inside the /compare page’s shadcn theme. Anywhere else they render transparent.",
    scope: "site",
    selectors: [
      { selector: `Literal[value=/${SHADCN_RESERVED_REGEX}/]`, message: SHADCN_RESERVED_MESSAGE },
      { selector: `TemplateElement[value.raw=/${SHADCN_RESERVED_REGEX}/]`, message: SHADCN_RESERVED_MESSAGE },
    ],
  },
  {
    id: "ff/component-type-size",
    name: "Components keep their type size",
    why: "A text-[13px] on a component freezes one step of the size ladder, so it stops following the site size. Pass size instead.",
    scope: "site",
    // `>` into the attribute, not a bare descendant: a component's own
    // className only. Without it the selector reaches through
    // `render={<span className="text-[13px]" />}` and flags the nested
    // element, which is a plain span rendering a row's internals.
    selectors: onElements(FF_COMPONENT_REGEX, HARDCODED_TYPE_REGEX, HARDCODED_TYPE_MESSAGE),
  },
  {
    id: "ff/accent-token",
    name: "The accent comes from --fluid-accent",
    why: "So the accent you pick reaches every component. The raw hex only ever appears as the token’s fallback.",
    scope: "registry",
    selectors: anywhere(RAW_ACCENT_REGEX, RAW_ACCENT_MESSAGE),
  },
  {
    id: "ff/registry-type-scale",
    name: "Shipped components use the type scale",
    why: "typeClass(role) or the size classes, never a raw text-[Npx] or leading-[…] that an installed component couldn’t follow.",
    scope: "registry",
    selectors: anywhere(REGISTRY_TYPE_REGEX, REGISTRY_TYPE_MESSAGE),
  },
];

/** The no-restricted-syntax entries for one scope: "site" runs the site
 *  checks, "registry" runs those plus the registry-only ones. */
export function restrictedSyntax(scope) {
  return FF_CHECKS.filter((c) => c.scope === "site" || scope === "registry").flatMap((c) => c.selectors);
}
