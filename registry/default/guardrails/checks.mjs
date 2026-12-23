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
const WEB_HREF = `:has(${value("^(https?:)?\\x2F\\x2F").map((v) => `JSXAttribute[name.name="href"] ${v}`).join(", ")})`;
const NO_FIELD_CLASS = ':not(:has(Identifier[name="fieldTouchClass"]))';

/**
 * Every check of the system that applies to an app built with it.
 * @type {Array<{ id: string, name: string, why: string, message: string, selectors: string[] }>}
 */
export const checks = [
  {
    id: "ff/type-styles",
    name: "Pick text sizes from the 5 styles",
    why: "Display, title, subtitle, body and caption cover every page. An in-between size makes two pages look like two products.",
    message:
      "Type comes from the 5 styles: typeClass(role, size) from @/lib/size-context, not Tailwind's text-xs to text-9xl.",
    selectors: inClasses("(^|[\\s:!])text-(xs|sm|base|lg|xl|[2-9]xl)($|[\\s!\\x2F])"),
  },
  {
    id: "ff/three-weights",
    name: "Stick to 3 font weights",
    why: "Normal for text, semibold for headings and selected items, bold for display. A fourth weight blurs what matters most.",
    message:
      "Text uses 3 weights: fontWeights.normal for text, fontWeights.semibold for headings and selected items, fontWeights.bold for the display style (via fontVariationSettings).",
    selectors: [
      ...value("'wght' (?!400|550|700)[0-9]"),
      ...value("(^|[\\s:!])font-(thin|extralight|light|medium|semibold|bold|extrabold|black)($|[\\s!])"),
    ],
  },
  {
    id: "ff/no-case-or-tracking",
    name: "No all caps, no letter-spacing",
    why: "Size and weight already show what comes first. Labels in caps or spaced out look like they belong to another product.",
    message: "Hierarchy comes from size and weight: no uppercase, no letter-spacing.",
    // tracking-normal is a reset, so it passes.
    selectors: inClasses("(^|[\\s:!])(uppercase($|[\\s!])|tracking-(?!normal)[a-z0-9\\[])"),
  },
  {
    id: "ff/two-text-colors",
    name: "Use 2 text colors",
    why: "Strong for what people read first, muted for the rest. To add color, color the icon, not the words.",
    message:
      "Text uses 2 colors: text-foreground or text-muted-foreground (text-background on dark fills), not an opacity step or a hue. Color an icon, not the words.",
    selectors: [
      ...inClasses("(^|[\\s:!])text-(muted-foreground|foreground|background)\\x2F[0-9]"),
      ...onElements(TEXT_ELEMENTS, `(^|[\\s:!])text-(${PALETTE}|white|black|\\[(#|rgb|hsl|oklch))`),
    ],
  },
  {
    id: "ff/focus-ring-token",
    name: "Every control has the same focus ring",
    why: "People who use a keyboard learn 1 signal for “you are here”, and it follows your theme.",
    message:
      "Focus indicators must use the --focus-ring token, e.g. focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)].",
    selectors: value(
      `\\bfocus(?:-visible|-within)?:(?:ring|outline|border)-(?:${PALETTE}|white|black|\\[(?!color:var\\(--focus-ring|var\\(--focus-ring))`,
    ),
  },
  {
    id: "ff/component-type-size",
    name: "Don’t set a font size on a component",
    why: "Its text grows and shrinks with its size, compact or default. A fixed size stays behind when the rest changes.",
    message: "Hardcoded font size on a component. Its type follows the size ladder: pass `size` instead.",
    // `>` into the attribute: a component's own className only, not one on an
    // element passed through its render prop.
    selectors: onElements(COMPONENTS, "\\btext-\\[[0-9]"),
  },
  {
    id: "ff/accent-token",
    name: "Change the accent in 1 place",
    why: "Every component reads the same accent, so a new brand color reaches all of them. A pasted hex stays behind.",
    message:
      "The accent comes from the token: var(--fluid-accent, #6B97FF) (or var(--focus-ring, #6B97FF) for focus rings), with color-mix() for shades, never the raw hex.",
    // "--fluid-accent": "#6B97FF" in a style object is where the token is set.
    selectors: value("(?<!(?:focus-ring|fluid-accent), ?)#6[bB]97[fF][fF]").map((v) =>
      `:not(Property[key.value="--fluid-accent"]) > ${v}`,
    ),
  },
  {
    id: "ff/spring-tokens",
    name: "Use the 3 motion speeds",
    why: "Fast, moderate or slow, by the size of what moves. A custom timing is a fourth speed that matches nothing else.",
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
    name: "Lists share 1 hover highlight",
    why: "It glides from row to row as you move. With a hover on each row, it blinks off and on between them.",
    message:
      "Rows share one hover highlight: useFluidHover with <FluidHoverHighlight />, not a hover: background on each row.",
    selectors: ROWS.flatMap((row) =>
      value("(^|[\\s])hover:bg-").map((v) => `${row} > JSXAttribute[name.name="className"] ${v}`),
    ),
  },
  {
    id: "ff/state-fills",
    name: "Use the shared hover and pressed colors",
    why: "They’re see-through tints, so they look right on any background, in light and dark. A fixed gray only suits one.",
    message: "Hover and pressed fills use the shared overlays, bg-hover and bg-active, not a gray of their own.",
    selectors: inClasses(
      `(^|[\\s:!])(hover|active):bg-(accent|muted|secondary|card|${GRAYS}|(black|white)\\x2F[0-9]+)($|[\\s!\\x2F])`,
    ),
  },
  {
    id: "ff/elevated-panels",
    name: "Raise floating panels with Elevated",
    why: "It picks the background and shadow for each level, so a menu inside a dialog still stands out.",
    message:
      "Floating panels use <Elevated> from @fluid/elevated, which picks the surface and shadow for their level, not a raw shadow class.",
    selectors: inClasses("(^|[\\s:!])shadow-(md|lg|xl|2xl)($|[\\s!\\x2F])"),
  },
  {
    id: "ff/shape-radius",
    name: "Corners follow your Radius setting",
    why: "Switch to Sharp or Pill and every corner changes. A fixed radius stays as it was.",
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
    name: "Draw every shortcut the same way",
    why: "⌘K looks the same in a tooltip, a menu or a sentence, so people spot a shortcut at a glance.",
    message: "Draw a shortcut with KeyCap or KeyCaps from @/lib/key-cap (or Tooltip's shortcut prop), not a raw <kbd>.",
    selectors: ['JSXOpeningElement[name.name="kbd"]'],
  },
  {
    id: "ff/page-reveals",
    name: "Reveal the page once, as a whole",
    why: "The page arrives as 1 gesture. A fade on each section makes people wait again every time they scroll.",
    message:
      "Reveal the page with 1 class on its container, reveal-landing or reveal-product (@fluid/reveal), not whileInView on each element.",
    selectors: ['JSXAttribute[name.name="whileInView"]'],
  },
  {
    id: "ff/no-browser-popups",
    name: "Use your own dialogs, not the browser’s",
    why: "Browser popups freeze the page and ignore your design. Browser tooltips never show on touch.",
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
    id: "ff/native-pickers",
    name: "Use your own select and date picker",
    why: "The browser draws its own list and calendar, with its own colors, corners and type. They never match the rest of your page.",
    message:
      'Use Select instead of a native <select>, and DatePicker instead of type="date". Where the phone\'s own picker is the better choice, disable this line and say so.',
    selectors: [
      'JSXOpeningElement[name.name="select"]',
      'JSXOpeningElement[name.name=/^(input|Input)$/] > JSXAttribute[name.name="type"] Literal[value="date"]',
    ],
  },
  {
    id: "ff/external-new-tab",
    name: "Open other websites in a new tab",
    why: "People follow the link and your page is still there when they come back. Links inside your site stay in the same tab.",
    message: 'A link to another website opens in a new tab: add target="_blank" and rel="noopener noreferrer", or the external prop on a Card or BannerAction.',
    // Only an address written in the link can be told apart from your own
    // pages. A target or a spread decided in code passes.
    selectors: [
      `JSXOpeningElement[name.name=/^(a|Link)$/]${WEB_HREF}:not(:has(JSXAttribute[name.name="target"] Literal[value="_blank"])):not(:has(JSXAttribute[name.name="target"] > JSXExpressionContainer)):not(:has(JSXSpreadAttribute))`,
      // These two have a prop for it.
      `JSXOpeningElement[name.name=/^(Card|BannerAction)$/]${WEB_HREF}:not(:has(JSXAttribute[name.name="external"]))`,
    ],
  },
  {
    id: "ff/icon-tooltip",
    name: "Give icon buttons a tooltip",
    why: "An icon alone is a guess. The tooltip names the action in the same words a screen reader says.",
    message: "Wrap an icon-only Button in <Tooltip content=\"…\">, with the same words as its aria-label.",
    selectors: [
      'JSXOpeningElement[name.name="Button"] > JSXAttribute[name.name="size"] > Literal[value=/^icon/]:not(JSXElement[openingElement.name.name=/Tooltip/] *)',
    ],
  },
  {
    id: "ff/no-auto-size",
    name: "Panels open to an exact height",
    why: "Measure the content first, then animate to that height. Otherwise a panel can overshoot and snap back.",
    message:
      'Animate to a measured size, not "auto": read offsetHeight (or offsetWidth) from an inner element with a ResizeObserver and animate the outer one to that number.',
    // initial: "auto" passes: the first paint, before there is a size to read.
    selectors: [
      'JSXAttribute[name.name=/^(animate|exit)$/] Property[key.name=/^(height|width)$/] Literal[value="auto"]',
    ],
  },
  {
    id: "ff/one-motion",
    name: "Use 1 animation library",
    why: "Motion used to be called Framer Motion. With both installed, the reduced motion setting can miss half your animations.",
    message: "Import from motion/react, the package the components use, not framer-motion.",
    selectors: ["ImportDeclaration[source.value=/^framer-motion($|\\x2F)/]"],
  },
  {
    id: "ff/no-slow-selectors",
    name: "Menus open without a stutter",
    why: "Some styles make the browser recheck the whole page every time a menu opens. On a long page, you feel it.",
    message:
      "This selector restyles the whole page each time a popup opens or closes. Put the state on the element itself as a data attribute, and name what follows (or use :not(:first-child)) instead of a sibling *.",
    selectors: inClasses(
      `(^|[\\s:!])((group|peer)-has-|has-(hover|open|aria-expanded|data-(open|popup-open|highlighted|active)|\\[[^\\s]*(:hover|:active|open|aria-expanded|data-highlighted))|\\[[^\\s]*[+~]_?\\*\\]:)`,
    ),
  },
  {
    id: "ff/touch-fields",
    name: "Make form text 16px on phones",
    why: "Below 16px, a phone can zoom the whole page in when you tap a field.",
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
  name: "Use Radix or Base UI, not both",
  why: "They do the same job. Mixing them loads everything twice, and menus and dialogs stop working well together.",
};

/** The icon set the project picked: the installed lib/icons-<set> files, or
 *  components.json's iconLibrary. */
export const oneIconSet = {
  id: "ff/one-icon-set",
  name: "Use 1 icon set",
  why: "Two sets draw the same arrow with different strokes. Stay with the one your components use.",
};

/** outtrue's no-rebuilt-primitives, which knows what components/ui holds,
 *  minus the rows of a custom fluid hover list: those are plain buttons. */
export const useInstalled = {
  id: "ff/use-installed",
  name: "Use the component you already have",
  why: "A hand-made button misses the focus ring, the sizes and the motion of yours, and won’t follow when yours changes.",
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
