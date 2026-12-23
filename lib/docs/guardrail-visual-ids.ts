/** Our rules /docs/guardrails draws instead of showing code: what goes wrong
 *  is something you see, so the picture says it and the class names don't.
 *  Each has a drawing in app/docs/guardrails/visuals.tsx (the type checker
 *  holds both to this list). The Markdown version keeps the code for all. */
export const GUARDRAIL_VISUAL_IDS = [
  "ff/type-styles",
  "ff/three-weights",
  "ff/no-case-or-tracking",
  "ff/two-text-colors",
  "ff/focus-ring-token",
  "ff/accent-token",
  "ff/state-fills",
  "ff/icon-tooltip",
  "ff/touch-fields",
  "ff/no-browser-popups",
  "ff/native-pickers",
  "ff/elevated-panels",
  "ff/shape-radius",
  "ff/key-cap",
  "ff/one-hover",
  "ff/one-icon-set",
  "ff/spacing-scale",
  "ff/gap-not-margins",
  "ff/no-negative-margins",
  "ff/no-spacers",
  "ff/current-page",
  "ff/real-links",
  "ff/no-page-reload",
  "ff/real-back",
  "ff/named-menus",
  "ff/skeletons",
  "ff/button-loading",
  "ff/image-size",
  "ff/icon-imports",
  "ff/fade-with-mask",
  "ff/isolate-blends",
  "ff/swap-together",
  "ff/icon-stroke",
  "ff/balanced-headings",
  "ff/pretty-descriptions",
] as const;

export type GuardrailVisualId = (typeof GUARDRAIL_VISUAL_IDS)[number];

export const hasVisual = (id: string): id is GuardrailVisualId =>
  (GUARDRAIL_VISUAL_IDS as readonly string[]).includes(id);
