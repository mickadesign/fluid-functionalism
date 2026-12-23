// Fluid Functionalism's own lint checks: the dos and don'ts of the system,
// written once. Most ship to other projects as @fluid/guardrails and live in
// registry/default/guardrails/checks.mjs; this adds the ones that only make
// sense in this repo. eslint.config.mjs turns them into no-restricted-syntax
// selectors, and /docs/guardrails lists them by `name` and `why`, so the page
// shows exactly what the linter runs (tests/guardrails.test.ts holds both to
// this list).

import { checks as SHARED } from "../../registry/default/guardrails/checks.mjs";

// Tailwind utilities reserved for the canonical-shadcn theme on /compare.
// See app/compare/shadcn-theme.css. These render as transparent outside
// `.shadcn-theme`; this rule blocks accidental use in FF components.
const SHADCN_RESERVED_MESSAGE =
  "Tailwind utility reserved for /compare's shadcn theme. Use FF tokens (bg-foreground, bg-card, bg-accent, bg-destructive, text-foreground, etc.) instead.";
const SHADCN_RESERVED_REGEX =
  "\\b(bg|text|border|ring|hover:bg|hover:text|focus-visible:ring|focus:ring)-(primary|secondary|popover|primary-foreground|secondary-foreground|popover-foreground|destructive-foreground)(\\/[0-9]+)?\\b";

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

// The site's type roles have their own classes, so these two messages name
// them: an installed project has typeClass() and `size`.
const SITE_MESSAGES = {
  "ff/type-styles":
    "Type comes from the 5 styles (/docs/typography): text-site-display / -title / -subtitle / -body / -caption on the site, typeClass(role) in the registry, not Tailwind's text-xs to text-9xl.",
  "ff/component-type-size":
    "Hardcoded font size on a component. Type follows the size ladder: pass `size`, or use a site type-scale role (text-site-caption / -body / -subtitle / -title / -display / -micro) so it tracks the site size step.",
};

// Where a shared check runs here. "site" is every .ts/.tsx file outside the
// shadcn originals and /compare, registry included; "app" is the same minus
// registry/**, whose components are what these rules point to (they hold the
// exact durations, the one <kbd>, the one highlight); "registry" is
// registry/** only.
const SCOPES = {
  "ff/accent-token": "registry",
  "ff/spring-tokens": "app",
  "ff/one-hover": "app",
  "ff/state-fills": "app",
  "ff/elevated-panels": "app",
  "ff/key-cap": "app",
  "ff/page-reveals": "app",
  "ff/touch-fields": "app",
  "ff/no-slow-selectors": "app",
  "ff/icon-tooltip": "app",
  "ff/shape-radius": "app",
};

const anywhere = (regex, message) => [
  { selector: `Literal[value=/${regex}/]`, message },
  { selector: `TemplateElement[value.raw=/${regex}/]`, message },
];

/** @typedef {{ id: string, name: string, why: string, scope: "site" | "app" | "registry", selectors: Array<{ selector: string, message: string }> }} FFCheck */

/** @type {FFCheck[]} */
export const FF_CHECKS = [
  ...SHARED.map(({ id, name, why, message, selectors }) => ({
    id,
    name,
    why,
    scope: SCOPES[id] ?? "site",
    selectors: [...new Set(selectors)].map((selector) => ({ selector, message: SITE_MESSAGES[id] ?? message })),
  })),
  {
    id: "ff/no-shadcn-only-colors",
    name: "No shadcn-only color classes",
    why: "bg-primary and its family exist only inside the /compare page’s shadcn theme. Anywhere else they render transparent.",
    scope: "site",
    selectors: anywhere(SHADCN_RESERVED_REGEX, SHADCN_RESERVED_MESSAGE),
  },
  {
    id: "ff/registry-type-scale",
    name: "Shipped components use the type scale",
    why: "typeClass(role) or the size classes, never a raw text-[Npx] or leading-[…] that an installed component couldn’t follow.",
    scope: "registry",
    selectors: anywhere(REGISTRY_TYPE_REGEX, REGISTRY_TYPE_MESSAGE),
  },
];

/** The no-restricted-syntax entries for one set of files: "site" is
 *  everything but registry/**, "registry" is registry/** only. */
export function restrictedSyntax(files) {
  const skip = files === "registry" ? "app" : "registry";
  return FF_CHECKS.filter((c) => c.scope !== skip).flatMap((c) => c.selectors);
}
