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

const MARGINS = "(^|[\\s:!])m[xytrblse]?-(?!auto|0($|[\\s!]))[0-9\\[]";
const attr = (name) => `:has(> JSXAttribute[name.name="${name}"])`;
const SPREAD_IN = ":has(JSXSpreadAttribute)";
const SPREAD = ":has(> JSXSpreadAttribute)";
const LINK = "[name.name=/^(a|Link)$/]";
const IN_BUTTON = 'JSXElement[openingElement.name.name="Button"]';
const SPINNER = [
  'JSXOpeningElement[name.name="Spinner"]',
  ...value("(^|[\\s:!])animate-spin($|[\\s!])").map((v) => `JSXOpeningElement > JSXAttribute[name.name="className"] ${v}`),
];

// 2 4 6 8 10 12 14 16 20 24 32 40 48 64 80 96px. Past 96px it's page layout,
// not the space between 2 things.
const SCALE = {
  steps: "(0|0\\.5|1|1\\.5|2|2\\.5|3|3\\.5|4|5|6|8|10|12|16|20|24)",
  px: "(0|1|2|4|6|8|10|12|14|16|20|24|32|40|48|64|80|96)",
};
// One-sided pl- and pr- make room for an icon laid over the edge, so their
// size is the icon's and they pass. A negative margin undoes another distance,
// so ff/no-negative-margins reads those.
const OFF_SCALE = `(^|[\\s:!])(p[xytb]?|m[xytrblse]?|gap(-[xy])?)-((?!${SCALE.steps}($|[\\s!]))(1?[0-9]|2[0-4])(\\.[0-9]+)?|\\[(?!${SCALE.px}px\\])[0-9]{0,2}(\\.[0-9]+)?px\\]|\\[[0-9.]+rem\\])($|[\\s!])`;

// Anything around it that already closes the blend off.
const NO_ISOLATE = `:not(JSXElement:has(${value("(^|[\\s:])isolate($|\\s)").join(", ")}) *)`;

// A list: marked up as one, or rows mapped straight into the element.
const LISTS = [
  "JSXOpeningElement[name.name=/^(ul|ol)$/]",
  'JSXOpeningElement:has(> JSXAttribute[name.name="role"][value.value=/^(list|listbox|menu|tablist|tree)$/])',
  'JSXElement:has(> JSXExpressionContainer[expression.callee.property.name="map"]) > JSXOpeningElement',
];
const FADED = `:has(${value("(^|[\\s:!])(scroll-fade|\\[?mask-)").map((v) => `JSXAttribute[name.name=/^(className|viewportClassName)$/] ${v}`).join(", ")})`;
const SCROLLS = `:has(${value("(^|[\\s:!])overflow(-[xy])?-(auto|scroll)($|[\\s!])").map((v) => `JSXAttribute[name.name="className"] ${v}`).join(", ")})`;

// A list of controls in a box that cuts what leaves it, with under 4px between
// them on a side. Rings drawn inside the control have nothing to lose.
const inClassName = (regex) => `:has(${value(regex).map((v) => `JSXAttribute[name.name="className"] ${v}`).join(", ")})`;
const pad = (sides) => inClassName(`(^|[\\s:!])p${sides}-(?!(0|0\\.5|px|\\[[0-3]px\\])($|[\\s!]))`);
const CLIPS = inClassName("(^|[\\s:!])overflow(-[xy])?-(auto|scroll|hidden|clip)($|[\\s!])");
const CONTROLS = ':has(JSXOpeningElement[name.name=/^(a|Link|button|Button|input|summary)$/])';
const INSET_RING = inClassName("ring-inset|outline-offset-\\[-|-outline-offset-");
const CROPS = `${CLIPS}:not(${pad("")}):not(${pad("[xls]")}${pad("[ytb]")})`;

// A name the file makes its own: declared, imported, destructured or passed in.
const OWN = (name) =>
  [
    `VariableDeclarator[id.name="${name}"]`,
    `:function > Identifier[name="${name}"]`,
    `ObjectPattern > Property[value.name="${name}"]`,
    `ObjectPattern > Property[value.left.name="${name}"]`,
    `ArrayPattern > Identifier[name="${name}"]`,
    ...["ImportSpecifier", "ImportDefaultSpecifier"].map((type) => `${type}[local.name="${name}"]`),
  ].join(", ");

// What an attribute is set to: the value itself, or one end of a ternary or a
// fallback. A string added to another or handed to a function isn't an address.
const WHOLE = ["", "JSXExpressionContainer > ", "JSXExpressionContainer > ConditionalExpression > ", "JSXExpressionContainer > ConditionalExpression > ConditionalExpression > ", "JSXExpressionContainer > LogicalExpression > "];

const FIELD = 'JSXOpeningElement[name.name=/^(input|textarea|select)$/] > JSXAttribute[name.name="className"]';
const WEB_HREF = `:has(${value("^(https?:)?\\x2F\\x2F").map((v) => `JSXAttribute[name.name="href"] ${v}`).join(", ")})`;
const NO_FIELD_CLASS = ':not(:has(Identifier[name="fieldTouchClass"]))';

// An emoji by its code units, so no flag is needed. Country flags aren't icons.
const EMOJI = "(\\uD83C(?![\\uDDE6-\\uDDFF])|\\uD83D|\\uD83E)[\\uDC00-\\uDFFF]|[\\u26A0\\u26A1\\u2705\\u2728\\u274C\\u2764\\u2B50]";
const LABELS = "JSXElement[openingElement.name.name=/^(button|a|Button|Link|Badge|h[1-6]|[A-Z][A-Za-z]*(Title|Heading))$/]";

// Button is primary unless told otherwise.
const PRIMARY = [
  `JSXElement[openingElement.name.name="Button"]:not(:has(JSXAttribute[name.name="variant"])):not(${SPREAD_IN})`,
  'JSXElement[openingElement.name.name="Button"]:has(JSXAttribute[name.name="variant"][value.value="primary"])',
];

/**
 * Every check of the system that applies to an app built with it.
 * @type {Array<{ id: string, name: string, why: string, message: string, selectors: string[], needsRouter?: boolean }>}
 */
export const checks = [
  {
    id: "ff/type-styles",
    name: "Always pick text sizes from the 5 styles",
    why: "Display, title, subtitle, body and caption cover every page. An in-between size makes two pages look like two products.",
    message:
      "Type comes from the 5 styles: typeClass(role, size) from @/lib/size-context, not Tailwind's text-xs to text-9xl.",
    selectors: inClasses("(^|[\\s:!])text-(xs|sm|base|lg|xl|[2-9]xl)($|[\\s!\\x2F])"),
  },
  {
    id: "ff/three-weights",
    name: "Always stick to 3 font weights",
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
    name: "Always write labels in sentence case",
    why: "Size and weight already show what comes first. Labels in caps or spaced out look like they belong to another product.",
    message: "Hierarchy comes from size and weight: no uppercase, no letter-spacing.",
    // tracking-normal is a reset, so it passes.
    selectors: inClasses("(^|[\\s:!])(uppercase($|[\\s!])|tracking-(?!normal)[a-z0-9\\[])"),
  },
  {
    id: "ff/two-text-colors",
    name: "Always keep text to 2 colors",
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
    name: "Always use the same focus ring",
    why: "People who use a keyboard learn 1 signal for “you are here”, and it follows your theme.",
    message:
      "Focus indicators must use the --focus-ring token, e.g. focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)].",
    selectors: value(
      `\\bfocus(?:-visible|-within)?:(?:ring|outline|border)-(?:${PALETTE}|white|black|\\[(?!color:var\\(--focus-ring|var\\(--focus-ring))`,
    ),
  },
  {
    id: "ff/component-type-size",
    name: "Always let a component set its own text size",
    why: "Its text grows and shrinks with its size, compact or default. A fixed size stays behind when the rest changes.",
    message: "Hardcoded font size on a component. Its type follows the size ladder: pass `size` instead.",
    // `>` into the attribute: a component's own className only, not one on an
    // element passed through its render prop.
    selectors: onElements(COMPONENTS, "\\btext-\\[[0-9]"),
  },
  {
    id: "ff/focus-ring-room",
    name: "Never crop a focus ring",
    why: "The ring sits 2px outside its control. At the edge of a list it gets cut, and people can’t see where they are.",
    message:
      "This list cuts the focus rings of what’s inside it: give it at least 4px of padding on every side (p-1), or draw the rings inside (ring-inset).",
    selectors: LISTS.map((list) => {
      const [element, opening] = list.includes(" > JSXOpeningElement") ? [list.split(" > JSXOpeningElement")[0], "JSXOpeningElement"] : ["JSXElement", list];
      return `${element}${CONTROLS}:not(${INSET_RING}) > ${opening}${CROPS}`;
    }),
  },
  {
    id: "ff/accent-token",
    name: "Always change the accent in 1 place",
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
    name: "Always use 1 of the 3 motion speeds",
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
    name: "Always share 1 hover highlight in a list",
    why: "It glides from row to row as you move. With a hover on each row, it blinks off and on between them.",
    message:
      "Rows share one hover highlight: useFluidHover with <FluidHoverHighlight />, not a hover: background on each row.",
    selectors: ROWS.flatMap((row) =>
      value("(^|[\\s])hover:bg-").map((v) => `${row} > JSXAttribute[name.name="className"] ${v}`),
    ),
  },
  {
    id: "ff/state-fills",
    name: "Always use the shared hover and pressed colors",
    why: "They’re see-through tints, so they look right on any background, in light and dark. A fixed gray only suits one.",
    message: "Hover and pressed fills use the shared overlays, bg-hover and bg-active, not a gray of their own.",
    selectors: inClasses(
      `(^|[\\s:!])(hover|active):bg-(accent|muted|secondary|card|${GRAYS}|(black|white)\\x2F[0-9]+)($|[\\s!\\x2F])`,
    ),
  },
  {
    id: "ff/elevated-panels",
    name: "Always lift floating panels off the page",
    why: "A menu inside a dialog still has to stand out. Elevated picks the background and shadow for each level.",
    message:
      "Floating panels use <Elevated> from @fluid/elevated, which picks the surface and shadow for their level, not a raw shadow class.",
    selectors: inClasses("(^|[\\s:!])shadow-(md|lg|xl|2xl)($|[\\s!\\x2F])"),
  },
  {
    id: "ff/shape-radius",
    name: "Always let corners follow your Radius setting",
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
    name: "Always draw shortcuts the same way",
    why: "⌘K looks the same in a tooltip, a menu or a sentence, so people spot a shortcut at a glance.",
    message: "Draw a shortcut with KeyCap or KeyCaps from @/lib/key-cap (or Tooltip's shortcut prop), not a raw <kbd>.",
    selectors: ['JSXOpeningElement[name.name="kbd"]'],
  },
  {
    id: "ff/page-reveals",
    name: "Always reveal the page once, as a whole",
    why: "The page arrives as 1 gesture. A fade on each section makes people wait again every time they scroll.",
    message:
      "Reveal the page with 1 class on its container, reveal-landing or reveal-product (@fluid/reveal), not whileInView on each element.",
    selectors: ['JSXAttribute[name.name="whileInView"]'],
  },
  {
    id: "ff/field-label",
    name: "Always give a field a label",
    why: "A placeholder disappears with the first letter. After that, nothing says what the field is for.",
    message: "A placeholder is not a label: wrap the field in Field with a label, link a <label> to its id, or add aria-label.",
    selectors: [
      `JSXOpeningElement[name.name=/^(input|textarea|Input|Textarea)$/]${attr("placeholder")}${["id", "aria-label", "aria-labelledby"].map((a) => `:not(${attr(a)})`).join("")}:not(${SPREAD}):not(JSXElement[openingElement.name.name=/^(label|Label|Field[A-Za-z]*)$/] *)`,
    ],
  },
  {
    id: "ff/allow-zoom",
    name: "Never block zoom",
    why: "Some people zoom in to read. Turning zoom off locks them out.",
    message: "Remove userScalable and maximumScale from the viewport. If the page zooms when a field is tapped, make its text 16px.",
    selectors: [
      'Property[key.name="userScalable"][value.value=false]',
      'Property[key.name="maximumScale"][value.value<5]',
      `JSXOpeningElement[name.name="meta"] > JSXAttribute[name.name="content"][value.value=/user-scalable=(no|0)|maximum-scale=[1-4]([^0-9]|$)/]`,
    ],
  },
  {
    id: "ff/no-browser-popups",
    name: "Always use your own dialogs, not the browser’s",
    why: "Browser popups freeze the page and ignore your design. Browser tooltips never show on touch.",
    message:
      "Use Dialog or Confirmation instead of alert(), confirm() and prompt(), and Tooltip instead of a title attribute.",
    // confirm() with no argument is a function of your own, and so is one the
    // file declares or imports (const confirm = useConfirm()).
    selectors: [
      ...["alert", "confirm", "prompt"].map(
        (name) => `Program:not(:has(${OWN(name)})) CallExpression[callee.name="${name}"][arguments.length>0]`,
      ),
      'CallExpression[callee.object.name=/^(window|globalThis)$/][callee.property.name=/^(alert|confirm|prompt)$/]',
      // An iframe's title is its accessible name; abbr's is its meaning.
      'JSXOpeningElement[name.name=/^(?!(iframe|abbr|object|embed|link|style)$)([a-z]|Button$)/] > JSXAttribute[name.name="title"]',
    ],
  },
  {
    id: "ff/native-pickers",
    name: "Always use your own select and date picker",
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
    name: "Always open other websites in a new tab",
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
    name: "Always give icon buttons a tooltip",
    why: "An icon alone is a guess. The tooltip names the action in the same words a screen reader says.",
    message: "Wrap an icon-only Button in <Tooltip content=\"…\">, with the same words as its aria-label.",
    selectors: [
      'JSXOpeningElement[name.name="Button"] > JSXAttribute[name.name="size"] > Literal[value=/^icon/]:not(JSXElement[openingElement.name.name=/Tooltip/] *)',
    ],
  },
  {
    id: "ff/no-auto-size",
    name: "Always open panels to an exact height",
    why: "A panel that has to guess its height can overshoot and snap back. Measure the content first, then open to that number.",
    message:
      'Animate to a measured size, not "auto": read offsetHeight (or offsetWidth) from an inner element with a ResizeObserver and animate the outer one to that number.',
    // initial: "auto" passes: the first paint, before there is a size to read.
    selectors: [
      'JSXAttribute[name.name=/^(animate|exit)$/] Property[key.name=/^(height|width)$/] Literal[value="auto"]',
    ],
  },
  {
    id: "ff/one-motion",
    name: "Always use 1 animation library",
    why: "Motion used to be called Framer Motion. With both installed, the reduced motion setting can miss half your animations.",
    message: "Import from motion/react, the package the components use, not framer-motion.",
    selectors: ["ImportDeclaration[source.value=/^framer-motion($|\\x2F)/]"],
  },
  {
    id: "ff/no-slow-selectors",
    name: "Always open menus without a stutter",
    why: "Some styles make the browser recheck the whole page every time a menu opens, and on a long page you feel it. Mark the open item itself instead.",
    message:
      "This selector restyles the whole page each time a popup opens or closes. Put the state on the element itself as a data attribute, and name what follows (or use :not(:first-child)) instead of a sibling *.",
    selectors: inClasses(
      `(^|[\\s:!])((group|peer)-has-|has-(hover|open|aria-expanded|data-(open|popup-open|highlighted|active)|\\[[^\\s]*(:hover|:active|open|aria-expanded|data-highlighted))|\\[[^\\s]*[+~]_?\\*\\]:)`,
    ),
  },
  {
    id: "ff/touch-fields",
    name: "Always make form text 16px on phones",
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
  {
    id: "ff/spacing-scale",
    name: "Always pick spacing from the scale",
    why: "The scale runs 2, 4, 6, 8, 10, 12, 14, 16, 20, 24 and up. 13px next to 12px looks like a mistake.",
    message:
      "Spacing comes from the scale: 2 4 6 8 10 12 14 16 20 24 32 40 48 64 80 96px (Tailwind 0.5 1 1.5 2 2.5 3 3.5 4 5 6 8 10 12 16 20 24). Take the nearest step.",
    selectors: inClasses(OFF_SCALE),
  },
  {
    id: "ff/gap-not-margins",
    name: "Always let the container set the gap",
    why: "Like auto layout in Figma: 1 gap for every item. With a margin on each, the last one leaves a space nobody asked for.",
    message: "Put `flex flex-col gap-*` (or grid) on the container instead of space-x-*, space-y-* or a margin on each item.",
    selectors: [
      ...inClasses("(^|[\\s:!])space-[xy]-[0-9\\[]"),
      ...MAPPED.flatMap((row) => value(MARGINS).map((v) => `${row} > JSXOpeningElement > JSXAttribute[name.name="className"] ${v}`)),
    ],
  },
  {
    id: "ff/no-negative-margins",
    name: "Always leave each thing its own space",
    why: "Pulled up with a negative margin, a title lands on the photo as soon as it wraps. A nudge of 12px or less, to line up an edge, is fine.",
    message:
      "Remove the padding or gap that pushed it away instead of pulling it back with a negative margin. Up to -3 (12px) passes, to line up an edge, and so does one its own padding gives back (-mx-4 px-4).",
    selectors: inClasses(
      // The second half finds the same padding on the same side, before or after.
      "(?<![^\\s:!])-m([xytrblse]?)-(?!(0|px|0\\.5|1|1\\.5|2|2\\.5|3)($|[\\s!])|\\[([0-9]|1[0-2])(\\.[0-9]+)?px\\])([0-9\\[]\\S*)(?!\\S)(?![^]*(?<![^\\s:!])p\\1-\\6($|\\s))(?<!(?<![^\\s:!])p\\1-\\6\\s[^]*)",
    ),
  },
  {
    id: "ff/no-spacers",
    name: "Always make space with a gap, not an empty box",
    why: "Empty boxes and blank lines are invisible, so nobody knows why they’re there or dares to remove them.",
    message: "Remove the empty element or the double <br /> and put the space in the container's gap or padding.",
    selectors: [
      ...["", "JSXExpressionContainer > "].map(
        (within) =>
          `JSXElement[children.length=0] > JSXOpeningElement[name.name=/^(div|span)$/][attributes.length=1] > JSXAttribute[name.name="className"] > ${within}Literal[value=/^((h|w)-(full|\\[?[0-9]\\S*)|shrink-0|block)( ((h|w)-(full|\\[?[0-9]\\S*)|shrink-0|block))*$/]`,
      ),
      'JSXElement[openingElement.name.name="br"] + JSXElement[openingElement.name.name="br"]',
      'JSXElement[openingElement.name.name="br"] + JSXText[value=/^\\s*$/] + JSXElement[openingElement.name.name="br"]',
    ],
  },
  {
    id: "ff/current-page",
    name: "Always show the current page in the menu",
    why: "People see where they are without reading the page. A screen reader says it too.",
    message:
      'Mark the link to the page you are on: aria-current="page" on a link, isActive on SidebarMenuButton, or use NavItem, which does it for you.',
    selectors: [
      `JSXElement[openingElement.name.name="nav"]:has(${MAPPED.map((row) => `${row} JSXOpeningElement${LINK}, ${row} > JSXOpeningElement${LINK}`).join(", ")}):not(:has(JSXAttribute[name.name="aria-current"])):not(JSXElement[openingElement.name.name=/^(footer|Footer)$/] *) > JSXOpeningElement`,
      ...MAPPED.map(
        (row) => `${row} JSXOpeningElement[name.name="SidebarMenuButton"]${attr("href")}:not(${attr("isActive")}):not(${SPREAD})`,
      ),
    ],
  },
  {
    id: "ff/real-links",
    name: "Always make links go somewhere",
    why: "A placeholder link looks finished, then jumps to the top of the page. It’s the easiest thing to ship by accident.",
    message: 'Give the link its address. If it does something on this page instead, it is a Button.',
    selectors: value("^(#|javascript:.*)?$").flatMap((v) => [
      `JSXAttribute[name.name="href"] > ${v}`,
      `JSXAttribute[name.name="href"] > JSXExpressionContainer > ${v}`,
      `JSXAttribute[name.name="href"] > JSXExpressionContainer > TemplateLiteral[expressions.length=0] > ${v}`,
    ]),
  },
  {
    id: "ff/no-page-reload",
    name: "Always move between pages without a reload",
    why: "A reload flashes white, closes what was open and loses your place. Your router swaps the page instead.",
    message: "Use your router's Link (or its navigate function) for your own pages, not <a href=\"/…\"> or window.location.",
    // Off in a project with no router: see plugin.mjs.
    needsRouter: true,
    // A file (/terms.pdf, /terms.pdf#page=2) and an API route are not pages.
    // In a template, the first piece says where it goes and the last one holds
    // the extension: `${CDN}/files` may be another site, `/files/${id}.pdf` is
    // a file.
    selectors: [
      "Literal[value=/^\\x2F(?!\\x2F|api\\x2F)(?![^?#]*\\.[a-z0-9]{2,5}([?#]|$))/]",
      "TemplateLiteral:not(:has(> TemplateElement[tail=true][value.raw=/\\.[a-z0-9]{2,5}([?#]|$)/])) > TemplateElement:first-child[value.raw=/^\\x2F(?!\\x2F|api\\x2F)(?![^?#]*\\.[a-z0-9]{2,5}[?#])/]",
    ].flatMap((v) => [
      ...WHOLE.map((at) => `JSXOpeningElement[name.name="a"]:not(:has(JSXAttribute[name.name=/^(target|download)$/])) > JSXAttribute[name.name="href"] > ${at}${v}`),
      `AssignmentExpression[left.property.name="href"][left.object.name="location"] > ${v}`,
      `AssignmentExpression[left.property.name="href"][left.object.property.name="location"] > ${v}`,
      `CallExpression[callee.property.name=/^(assign|replace)$/][callee.object.name="location"] > ${v}`,
      `CallExpression[callee.property.name=/^(assign|replace)$/][callee.object.property.name="location"] > ${v}`,
    ]),
  },
  {
    id: "ff/real-back",
    name: "Always send “Back” to a real page",
    why: "Someone who arrived from Google has nothing behind them on your site, so “go back” sends them away.",
    message: "Link to the page above this one instead of calling history.back(), router.back() or navigate(-1).",
    selectors: [
      'CallExpression[callee.property.name="back"][callee.object.name=/^(history|router|navigation)$/]',
      'CallExpression[callee.property.name="back"][callee.object.property.name="history"]',
      'CallExpression[callee.name="navigate"] > UnaryExpression[operator="-"]',
    ],
  },
  {
    id: "ff/named-menus",
    name: "Always name your menus",
    why: "Most pages have more than 1. Without a name, a screen reader calls each of them “navigation”.",
    message: 'Name the <nav> for what it holds: aria-label="Main", "Settings" or "On this page".',
    selectors: [`JSXOpeningElement[name.name="nav"]:not(:has(> JSXAttribute[name.name=/^aria-label(ledby)?$/])):not(${SPREAD})`],
  },
  {
    id: "ff/skeletons",
    name: "Always show the shape of what’s coming",
    why: "A skeleton says what to expect, and nothing jumps when the content lands. A spinner only says “wait”.",
    message:
      "Show a Skeleton the size of the real content, in a reveal-swap (@fluid/reveal), instead of a spinner or the word Loading.",
    selectors: [
      ...SPINNER.map((v) => `${v}:not(${IN_BUTTON} *)`),
      `JSXElement:not([openingElement.name.name="Button"]):not(:has(${value("sr-only").map((v) => `JSXAttribute[name.name="className"] ${v}`).join(", ")})) > JSXText[value=/^\\s*Loading( [a-z]+)?(…|\\.\\.\\.)?\\s*$/]`,
    ],
  },
  {
    id: "ff/button-loading",
    name: "Always use the button’s own loading state",
    why: "It keeps the button’s width and blocks a second click. A spinner added by hand pushes the label aside.",
    message: "Pass `loading` to Button instead of putting a spinner inside it.",
    selectors: SPINNER.map((v) => `${IN_BUTTON} ${v}`),
  },
  {
    id: "ff/image-size",
    name: "Always hold a place for images",
    why: "Without a size, an image takes no room until it loads, then pushes everything below it down.",
    message: "Give the <img> a width and a height, or a class that sizes it (aspect-video, size-10, h-40).",
    selectors: [
      `JSXOpeningElement[name.name="img"]:not(:has(> JSXAttribute[name.name=/^(width|height|style)$/])):not(${SPREAD})${value("(^|[\\s:!])(size|aspect|h|inset)-").map((v) => `:not(:has(JSXAttribute[name.name="className"] ${v}))`).join("")}`,
    ],
  },
  {
    id: "ff/icon-imports",
    name: "Always load only the icons you use",
    why: "Bringing in the whole set can add more than a thousand icons to the page, and it opens later for everyone.",
    message: 'Import each icon by name: import { Check } from "lucide-react".',
    selectors: [
      `ImportDeclaration[source.value=/^(lucide-react|@tabler\\x2F|@phosphor-icons\\x2F|@hugeicons\\x2F|@untitledui\\x2Ficons|@radix-ui\\x2Freact-icons|@remixicon\\x2F|@heroicons\\x2F|react-icons)/] > ImportNamespaceSpecifier`,
      'ImportDeclaration[source.value="lucide-react"] > ImportSpecifier[imported.name="icons"]',
    ],
  },
  {
    id: "ff/scroll-fade",
    name: "Always fade the edges of a scrolling list",
    why: "A row cut in half looks like a mistake. Fading out, it says there’s more to scroll. Fade the rows themselves, with a mask, so it works on any background.",
    message:
      "Fade the rows themselves: add `scroll-fade` (or `scroll-fade-x` sideways) to what scrolls, or to viewportClassName on ScrollArea. It comes with @fluid/scroll-area. Don't paint a strip of the background over them; anywhere else, use a mask-image gradient.",
    selectors: [
      ...LISTS.map((list) => `${list}${SCROLLS}:not(${FADED})`),
      // Both ways at once has no fade. Classes passed in by name can hold one.
      `JSXElement[openingElement.name.name="ScrollArea"]:has(CallExpression[callee.property.name="map"]) > JSXOpeningElement:not(${FADED}):not(:has(> JSXAttribute[name.name="orientation"][value.value="both"])):not(:has(> JSXAttribute[name.name="viewportClassName"][value.expression.type="Identifier"])):not(${SPREAD})`,
      // A strip painted over the edge. Only page and panel colors: a dark scrim
      // under text on a photo is fine.
      ...inClasses(
        "^(?=[^]*(^|[\\s:!])bg-(gradient|linear)-to-)(?=[^]*(^|[\\s:!])(from|to)-transparent)[^]*(^|[\\s:!])(from|to)-(background|card|popover|sidebar|white|surface-[0-9])($|[\\s!\\x2F])",
      ),
    ],
  },
  {
    id: "ff/one-primary",
    name: "Always keep 1 main button",
    why: "With 2 strong buttons side by side, people have to stop and work out which one moves them forward.",
    message: 'Two primary Buttons sit side by side. Keep the one that moves people forward, and give the other variant="secondary", "tertiary" or "ghost".',
    // Nothing between them but the line break or space in the code.
    selectors: PRIMARY.flatMap((first) =>
      PRIMARY.flatMap((second) => ["", "JSXText[value=/^\\s*$/] + "].map((space) => `${first} + ${space}${second} > JSXOpeningElement`)),
    ),
  },
  {
    id: "ff/screen-height",
    name: "Always fit the height people see",
    why: "On a phone, the browser’s bars cover part of a full-height page, and the button at the bottom with it.",
    message: "Use dvh, the height that's really visible: h-dvh, min-h-dvh or 100dvh, not h-screen or 100vh.",
    selectors: [
      ...inClasses("(^|[\\s:!])(min-|max-)?h-(screen($|[\\s!])|\\[[^\\]]*100vh)"),
      ...value("(^|[^0-9a-z])100vh").map((v) => `JSXAttribute[name.name="style"] Property[key.name=/^(min|max)?[hH]eight$/] ${v}`),
    ],
  },
  {
    id: "ff/layers",
    name: "Always stack from the same 5 layers",
    why: "Sticky, overlay, dialog, menu, tooltip: each has its place. A made-up number ends up over something it shouldn’t cover.",
    message:
      "Anything that floats over the page takes a layer: z-(--z-sticky), z-(--z-overlay), z-(--z-modal), z-(--z-popover) or z-(--z-tooltip). Inside 1 component, stay under 40.",
    // Under 40 it's order inside a component, not over the page.
    selectors: [
      ...inClasses("(^|[\\s:!])z-(\\[)?([4-9][0-9]|[0-9]{3,})\\]?($|[\\s!])"),
      'JSXAttribute[name.name="style"] Property[key.name="zIndex"][value.value>39]',
    ],
  },
  {
    id: "ff/isolate-blends",
    name: "Always keep blend effects inside their component",
    why: "A blend mixes with everything behind it, the page included. Closed off, it looks the same wherever you place it.",
    message: "Add `isolate` to the component's outer element, so the blend stops there.",
    selectors: [
      ...value("(^|[\\s:!])mix-blend-(?!normal)").map((v) => `JSXAttribute[name.name="className"] ${v}${NO_ISOLATE}`),
      `JSXAttribute[name.name="style"] Property[key.name="mixBlendMode"]${NO_ISOLATE}`,
    ],
  },
  {
    id: "ff/swap-together",
    name: "Always swap things at the same time",
    why: "The new one arrives while the old one leaves. One after the other takes twice as long, with a blank moment in between.",
    message:
      'Drop mode="wait" from AnimatePresence and put both in the same place: a grid cell (`grid *:col-start-1 *:row-start-1`), or mode="popLayout".',
    selectors: value("^wait$").map((v) => `JSXOpeningElement[name.name="AnimatePresence"] > JSXAttribute[name.name="mode"] ${v}`),
  },
  {
    id: "ff/no-emoji-icons",
    name: "Never use an emoji as an icon",
    why: "An emoji looks different on every device, and ignores your colors. Icons from your set match everything around them.",
    message: "Use an icon from your set, or useIcons(), in place of the emoji. If it says nothing, leave it out.",
    selectors: [
      `${LABELS} > JSXText[value=/${EMOJI}/]`,
      `${LABELS} > JSXElement > JSXText[value=/${EMOJI}/]`,
      `${LABELS} > JSXExpressionContainer > Literal[value=/${EMOJI}/]`,
      `Property[key.name="icon"] > Literal[value=/${EMOJI}/]`,
      `JSXAttribute[name.name=/^(icon|leadingIcon|trailingIcon)$/] Literal[value=/${EMOJI}/]`,
    ],
  },
  {
    id: "ff/icon-stroke",
    name: "Always draw icons with the same line",
    why: "Thin next to thick looks like 2 sets. There are 2 lines: 1.5 at rest, 2 when it’s selected or very small.",
    message: "Icons take strokeWidth 1.5, or 2 when selected, hovered or under 14px. No other value.",
    // Charts (Recharts) take the same prop for the lines they plot.
    selectors: [
      'JSXOpeningElement[name.name=/^[A-Z]/]:not([name.name=/^(Line|Area|Bar|Radar|RadialBar|Pie|Scatter|Funnel|Cell|Sector|Curve|Dot|Rectangle|CartesianGrid|PolarGrid|Reference(Line|Area|Dot)|ErrorBar|Brush|[XYZ]Axis|Polar(Angle|Radius)Axis|Treemap|Sankey)$/]):not(:has(> JSXAttribute[name.name="dataKey"])) > JSXAttribute[name.name="strokeWidth"] Literal[raw=/^.?[0-9.]+.?$/]:not([value=1.5]):not([value=2]):not([value="1.5"]):not([value="2"])',
    ],
  },
];

// The next five depend on the project they run in, so plugin.mjs builds them.

/** Radix or Base UI, whichever components.json installs. */
export const oneFlavor = {
  id: "ff/one-flavor",
  name: "Always use Radix or Base UI, not both",
  why: "They do the same job. Mixing them loads everything twice, and menus and dialogs stop working well together.",
};

/** The icon set the project picked: the installed lib/icons-<set> files, or
 *  components.json's iconLibrary. */
export const oneIconSet = {
  id: "ff/one-icon-set",
  name: "Always use 1 icon set",
  why: "Two sets draw the same arrow with different strokes. Stay with the one your components use.",
};

/** outtrue's no-rebuilt-primitives, which knows what components/ui holds,
 *  minus the rows of a custom fluid hover list: those are plain buttons. */
export const useInstalled = {
  id: "ff/use-installed",
  name: "Use the component you already have",
  why: "A hand-made button misses the focus ring, the sizes and the motion of yours, and won’t follow when yours changes.",
};

/** outtrue's text-wrap, split in 2. It reads the stylesheets, so setting the
 *  wrap once for the whole project passes. */
export const balancedHeadings = {
  id: "ff/balanced-headings",
  name: "Balance the lines of a heading",
  why: "Its lines come out about the same length. Left alone, a heading can fill 1 line and drop its last word on the next.",
  message:
    "Add `text-balance` to this heading, or set it once in your stylesheet: `@layer base { h1, h2, h3 { text-wrap: balance } }`.",
};
export const prettyDescriptions = {
  id: "ff/pretty-descriptions",
  name: "End a description on 2 words or more",
  why: "A lone word on the last line looks like a mistake. Pretty wrapping brings another word down with it.",
  message: "Add `text-pretty` to this paragraph, or set it once in your stylesheet: `@layer base { p { text-wrap: pretty } }`.",
};

export const projectRules = [oneFlavor, oneIconSet, useInstalled, balancedHeadings, prettyDescriptions];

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
