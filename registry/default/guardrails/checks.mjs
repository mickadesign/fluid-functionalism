// What each guardrail looks for: plain data, no imports. index.mjs turns it
// into ESLint rules, and /docs/guardrails lists it by name and why.

const PALETTE =
  "(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]{2,3}";
const GRAYS = "(?:slate|gray|zinc|neutral|stone)-[0-9]{2,3}";

// Selectors hold their regexes between slashes, so a slash inside one is
// written \x2F.
const value = (regex) => [`Literal[value=/${regex}/]`, `TemplateElement[value.raw=/${regex}/]`];
const inClasses = (regex) =>
  ['JSXAttribute[name.name="className"]', "CallExpression[callee.name=/^(cn|cva|clsx)$/]"].flatMap((scope) =>
    value(regex).map((v) => `${scope} ${v}`),
  );
const onElements = (names, regex) =>
  value(regex).map((v) => `JSXOpeningElement[name.name=/${names}/] > JSXAttribute[name.name="className"] ${v}`);

const TEXT_ELEMENTS = "^(p|span|h[1-6]|label|li|td|th|dt|dd|time|small|strong|em|blockquote|figcaption|kbd)$";
const COMPONENTS =
  "^(Accordion|AskUser|Badge|Button|Card|Chat|Checkbox|Color|Dialog|Dropdown|Elevated|Input|Menu|Nav|Radio|Scroll|Select|Sidebar|Slider|Switch|Table|Tabs|Thinking|Tooltip)";

// A row is what .map() returns, or the control right inside a mapped <li>.
const MAPPED = [
  'CallExpression[callee.property.name="map"] > ArrowFunctionExpression > JSXElement',
  'CallExpression[callee.property.name="map"] > ArrowFunctionExpression > BlockStatement > ReturnStatement > JSXElement',
];
const ROWS = MAPPED.flatMap((row) => [
  `${row} > JSXOpeningElement[name.name=/^[a-z]/]`,
  `${row}[openingElement.name.name="li"] > JSXElement > JSXOpeningElement[name.name=/^[a-z]/]`,
]);

const FIELD = 'JSXOpeningElement[name.name=/^(input|textarea|select)$/] > JSXAttribute[name.name="className"]';
const NO_FIELD_CLASS = ':not(:has(Identifier[name="fieldTouchClass"]))';

/**
 * Every check of the system that applies to an app built with it.
 * @type {Array<{ id: string, name: string, why: string, message: string, selectors: string[] }>}
 */
export const checks = [
  {
    id: "ff/type-styles",
    name: "Type comes from the 5 styles",
    why: "Tailwind’s text-xs to text-9xl sit outside the scale, so a size picked from there drifts from every other page.",
    message:
      "Type comes from the 5 styles: typeClass(role, size) from @/lib/size-context, not Tailwind's text-xs to text-9xl.",
    selectors: inClasses("(^|[\\s:!])text-(xs|sm|base|lg|xl|[2-9]xl)($|[\\s!\\x2F])"),
  },
  {
    id: "ff/three-weights",
    name: "Text uses 3 weights",
    why: "Normal for text, semibold for headings and selected items, bold for display. A fourth weight is a fourth voice.",
    message:
      "Text uses 3 weights: fontWeights.normal for text, fontWeights.semibold for headings and selected items, fontWeights.bold for the display style (via fontVariationSettings).",
    selectors: [
      ...value("'wght' (?!400|550|700)[0-9]"),
      ...value("(^|[\\s:!])font-(thin|extralight|light|medium|semibold|bold|extrabold|black)($|[\\s!])"),
    ],
  },
  {
    id: "ff/no-case-or-tracking",
    name: "No uppercase, no letter-spacing",
    why: "Hierarchy comes from size and weight, so labels read the same in every component.",
    message: "Hierarchy comes from size and weight: no uppercase, no letter-spacing.",
    // tracking-normal is a reset, so it passes.
    selectors: inClasses("(^|[\\s:!])(uppercase($|[\\s!])|tracking-(?!normal)[a-z0-9\\[])"),
  },
  {
    id: "ff/two-text-colors",
    name: "Text is foreground or muted",
    why: "No opacity steps of either, and no hue on words. Color the icon, not the text.",
    message:
      "Text uses 2 colors: text-foreground or text-muted-foreground (text-background on dark fills), not an opacity step or a hue. Color an icon, not the words.",
    selectors: [
      ...inClasses("(^|[\\s:!])text-(muted-foreground|foreground|background)\\x2F[0-9]"),
      ...onElements(TEXT_ELEMENTS, `(^|[\\s:!])text-(${PALETTE}|white|black|\\[(#|rgb|hsl|oklch))`),
    ],
  },
  {
    id: "ff/focus-ring-token",
    name: "Focus rings use --focus-ring",
    why: "Every control shows the same ring, and it follows the theme.",
    message:
      "Focus indicators must use the --focus-ring token, e.g. focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)].",
    selectors: value(
      `\\bfocus(?:-visible|-within)?:(?:ring|outline|border)-(?:${PALETTE}|white|black|\\[(?!color:var\\(--focus-ring|var\\(--focus-ring))`,
    ),
  },
  {
    id: "ff/component-type-size",
    name: "Components keep their type size",
    why: "A text-[13px] on a component freezes one step of the size ladder, so it stops following the size you set. Pass size instead.",
    message: "Hardcoded font size on a component. Its type follows the size ladder: pass `size` instead.",
    // `>` into the attribute: a component's own className only, not one on an
    // element passed through its render prop.
    selectors: onElements(COMPONENTS, "\\btext-\\[[0-9]"),
  },
  {
    id: "ff/accent-token",
    name: "The accent comes from --fluid-accent",
    why: "So the accent you pick reaches every component. The raw hex only ever appears as the token’s fallback.",
    message:
      "The accent comes from the token: var(--fluid-accent, #6B97FF) (or var(--focus-ring, #6B97FF) for focus rings), with color-mix() for shades, never the raw hex.",
    // "--fluid-accent": "#6B97FF" in a style object is where the token is set.
    selectors: value("(?<!(?:focus-ring|fluid-accent), ?)#6[bB]97[fF][fF]").map((v) =>
      `:not(Property[key.value="--fluid-accent"]) > ${v}`,
    ),
  },
  {
    id: "ff/spring-tokens",
    name: "Motion uses the 3 springs",
    why: "Pick fast, moderate or slow by the size of what moves. A hand-written duration is a fourth speed nobody else uses.",
    message:
      "Motion uses the 3 springs: spring.fast, spring.moderate or spring.slow from @/lib/springs, and the tier's .exit for a dismissal, not a hand-written duration or spring.",
    // A loop (repeat) runs at its own pace; duration: 0 is how motion snaps.
    selectors: [
      'JSXAttribute[name.name=/^(transition|animate|exit)$/] ObjectExpression:not(:has(> Property[key.name="repeat"])) > Property[key.name="duration"] > Literal[value>0]',
      'JSXAttribute[name.name=/^(transition|animate|exit)$/] Property[key.name="type"] > Literal[value="spring"]',
    ],
  },
  {
    id: "ff/one-hover",
    name: "A list shares 1 hover",
    why: "One highlight glides from row to row. A hover: background on each row blinks off and on between them.",
    message:
      "Rows share one hover highlight: useFluidHover with <FluidHoverHighlight />, not a hover: background on each row.",
    selectors: ROWS.flatMap((row) =>
      value("(^|[\\s])hover:bg-").map((v) => `${row} > JSXAttribute[name.name="className"] ${v}`),
    ),
  },
  {
    id: "ff/state-fills",
    name: "Hover and pressed fills are tokens",
    why: "bg-hover and bg-active are overlays, so they read the same on every surface, in light and dark.",
    message: "Hover and pressed fills use the shared overlays, bg-hover and bg-active, not a gray of their own.",
    selectors: inClasses(
      `(^|[\\s:!])(hover|active):bg-(accent|muted|secondary|card|${GRAYS}|(black|white)\\x2F[0-9]+)($|[\\s!\\x2F])`,
    ),
  },
  {
    id: "ff/elevated-panels",
    name: "Floating panels use Elevated",
    why: "It picks the surface and shadow for the level it sits on, so a popup inside a dialog still stands out.",
    message:
      "Floating panels use <Elevated> from @fluid/elevated, which picks the surface and shadow for their level, not a raw shadow class.",
    selectors: inClasses("(^|[\\s:!])shadow-(md|lg|xl|2xl)($|[\\s!\\x2F])"),
  },
  {
    id: "ff/shape-radius",
    name: "Corners follow the Radius setting",
    why: "A fixed rounded-lg stays rounded when the app is set to Sharp or Pill.",
    message:
      "Corners follow the Radius setting: useShape() from @/lib/shape-context (shape.container for a card or panel, shape.bg for a row, shape.button, shape.input), nestedRadius() for an inset, or rounded-[var(--shape-input-radius,8px)] in a server component, not a fixed rounded-lg.",
    // A radius picked per shape passes: { pill, rounded, sharp } maps and
    // sharp ? … : ….
    selectors: inClasses("(^|[\\s:!])rounded(-[trblse]{1,2})?-(md|lg|xl|[234]xl)($|[\\s!])").map(
      (s) =>
        `${s}:not(Property[key.name=/^(pill|rounded|sharp)$/] > *):not(ConditionalExpression[test.name=/^(sharp|isSharp)$/] > *)`,
    ),
  },
  {
    id: "ff/key-cap",
    name: "Every shortcut is the same cap",
    why: "KeyCap draws one filled cap everywhere, tooltips and menus included.",
    message: "Draw a shortcut with KeyCap or KeyCaps from @/lib/key-cap (or Tooltip's shortcut prop), not a raw <kbd>.",
    selectors: ['JSXOpeningElement[name.name="kbd"]'],
  },
  {
    id: "ff/page-reveals",
    name: "Page reveals are 1 class",
    why: "Put reveal-landing or reveal-product on the page, not a fade on every element that scrolls into view.",
    message:
      "Reveal the page with 1 class on its container, reveal-landing or reveal-product (@fluid/reveal), not whileInView on each element.",
    selectors: ['JSXAttribute[name.name="whileInView"]'],
  },
  {
    id: "ff/no-browser-popups",
    name: "No browser popups",
    why: "alert() and confirm() freeze the page in the browser’s own style, and title= never shows on touch or keyboard focus.",
    message:
      "Use Dialog or Confirmation instead of alert(), confirm() and prompt(), and Tooltip instead of a title attribute.",
    // Bare confirm() with no argument is a function of your own.
    selectors: [
      "CallExpression[callee.name=/^(alert|confirm|prompt)$/][arguments.length>0]",
      'CallExpression[callee.object.name=/^(window|globalThis)$/][callee.property.name=/^(alert|confirm|prompt)$/]',
      // An iframe's title is its accessible name; abbr's is its meaning.
      'JSXOpeningElement[name.name=/^(?!(iframe|abbr|object|embed|link|style)$)([a-z]|Button$)/] > JSXAttribute[name.name="title"]',
    ],
  },
  {
    id: "ff/icon-tooltip",
    name: "Icon buttons have a tooltip",
    why: "An icon alone is a guess. The tooltip says the same words as its aria-label.",
    message: "Wrap an icon-only Button in <Tooltip content=\"…\">, with the same words as its aria-label.",
    selectors: [
      'JSXOpeningElement[name.name="Button"] > JSXAttribute[name.name="size"] > Literal[value=/^icon/]:not(JSXElement[openingElement.name.name=/Tooltip/] *)',
    ],
  },
  {
    id: "ff/no-auto-size",
    name: "Heights animate to a number",
    why: "Motion measures “auto” on screen, so inside a scaled parent the box overshoots and snaps back. Measure the content and animate to that.",
    message:
      'Animate to a measured size, not "auto": read offsetHeight (or offsetWidth) from an inner element with a ResizeObserver and animate the outer one to that number.',
    // initial: "auto" passes: the first paint, before there is a size to read.
    selectors: [
      'JSXAttribute[name.name=/^(animate|exit)$/] Property[key.name=/^(height|width)$/] Literal[value="auto"]',
    ],
  },
  {
    id: "ff/one-motion",
    name: "Motion comes from motion/react",
    why: "framer-motion is the same library under its old name. With both installed, the reduced motion setting only reaches one of them.",
    message: "Import from motion/react, the package the components use, not framer-motion.",
    selectors: ["ImportDeclaration[source.value=/^framer-motion($|\\x2F)/]"],
  },
  {
    id: "ff/no-slow-selectors",
    name: "Opening a menu doesn’t restyle the page",
    why: "has-[…] on an open or hover state, and [&>*+*], make the browser recheck every element each time a popup mounts.",
    message:
      "This selector restyles the whole page each time a popup opens or closes. Put the state on the element itself as a data attribute, and name what follows (or use :not(:first-child)) instead of a sibling *.",
    selectors: inClasses(
      `(^|[\\s:!])((group|peer)-has-|has-(hover|open|aria-expanded|data-(open|popup-open|highlighted|active)|\\[[^\\s]*(:hover|:active|open|aria-expanded|data-highlighted))|\\[[^\\s]*[+~]_?\\*\\]:)`,
    ),
  },
  {
    id: "ff/touch-fields",
    name: "Fields are 16px on touch",
    why: "iOS Safari zooms the whole page into a focused field with smaller text.",
    message:
      "iOS zooms the page into a focused field under 16px: use useSize().field, or add fieldTouchClass from @/lib/size-context to its classes.",
    selectors: [
      ...value("^(?!.*pointer-coarse:text-\\[16px\\])(.*\\s)?text-(xs|sm|body|caption|micro|\\[(1[0-5]|[0-9])px\\])($|[\\s!\\x2F])").map(
        (v) => `${FIELD}${NO_FIELD_CLASS} ${v}`,
      ),
      `${FIELD}${NO_FIELD_CLASS} CallExpression[callee.name="typeClass"]`,
    ],
  },
];

// The next three depend on the project they run in, so index.mjs builds them.

/** Radix or Base UI, whichever components.json installs. */
export const oneFlavor = {
  id: "ff/one-flavor",
  name: "1 primitive library per project",
  why: "Radix or Base UI, the one your components were installed on. Mixing them ships two popups, two focus traps, two of everything.",
};

/** The icon set the project picked: the installed lib/icons-<set> files, or
 *  components.json's iconLibrary. */
export const oneIconSet = {
  id: "ff/one-icon-set",
  name: "1 icon library per project",
  why: "Two sets draw the same arrow at two weights. Your components already follow the one you picked.",
};

/** outtrue's no-rebuilt-primitives, which knows what components/ui holds,
 *  minus the rows of a custom fluid hover list: those are plain buttons. */
export const useInstalled = {
  id: "ff/use-installed",
  name: "Use the component you installed",
  why: "A hand-made button has none of the focus ring, sizes or motion of the one in components/ui.",
};

export const projectRules = [oneFlavor, oneIconSet, useInstalled];

/** The outtrue rules that hold in any app: accessibility, links and forms,
 *  layout, motion, color, and components used as they come
 *  (github.com/jakubkrehel/outtrue). */
export const outtrueRules = [
  "layout-only-classname",
  "no-reach-in-selectors",
  "no-theme-overrides",
  "known-tokens",
  "text-contrast",
  "visible-focus",
  "reveal-on-focus",
  "no-hidden-focusable",
  "min-hit-area",
  "icon-button-label",
  "aria-label-needs-role",
  "label-in-name",
  "no-redundant-aria-label",
  "descriptive-link-text",
  "dialog-needs-name",
  "image-needs-name",
  "no-dangling-label",
  "no-double-disabled",
  "stable-live-region",
  "no-hidden-live-region",
  "muted-autoplay",
  "pausable-video",
  "reduced-motion-scroll",
  "link-for-navigation",
  "no-link-in-button-part",
  "no-disabled-submit",
  "input-autocomplete",
  "no-number-input-for-codes",
  "no-paste-block",
  "no-squashed-icons",
  "minmax-fr-tracks",
  "overlay-fits-viewport",
  "contain-overlay-scroll",
  "concentric-border-radius",
  "no-dead-variants",
  "no-sticky-hover",
  "sized-next-image",
  "valid-transition-list",
  "transition-covers-change",
  "no-transition-all",
  "inert-when-invisible",
  "no-press-when-disabled",
  "unique-layout-id",
  "origin-from-trigger",
  "reduced-motion-guard",
  "touch-action-on-drag",
  "lazy-motion-features",
  "no-measure-on-animated",
  "no-theme-switch-transition",
];
