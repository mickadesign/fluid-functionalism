/** The rules /docs/guardrails draws instead of showing code: what goes wrong
 *  is something you see, so the picture says it and the class names don't.
 *  Each has a drawing in app/docs/guardrails/visuals.tsx (the type checker
 *  holds both to this list). The Markdown version keeps the code for all. */
export const GUARDRAIL_VISUAL_IDS = [
  "ff/type-styles",
  "ff/three-weights",
  "ff/no-case-or-tracking",
  "outtrue/smart-punctuation",
  "outtrue/text-wrap",
  "outtrue/tabular-numbers",
  "ff/two-text-colors",
  "ff/focus-ring-token",
  "ff/accent-token",
  "ff/state-fills",
  "outtrue/text-contrast",
  "ff/icon-tooltip",
  "outtrue/visible-focus",
  "outtrue/min-hit-area",
  "outtrue/descriptive-link-text",
  "ff/touch-fields",
  "ff/no-browser-popups",
  "outtrue/no-disabled-submit",
  "ff/elevated-panels",
  "ff/shape-radius",
  "ff/key-cap",
  "outtrue/no-squashed-icons",
  "outtrue/minmax-fr-tracks",
  "outtrue/overlay-fits-viewport",
  "outtrue/concentric-border-radius",
  "ff/one-hover",
  "outtrue/origin-from-trigger",
  "ff/one-icon-set",
] as const;

export type GuardrailVisualId = (typeof GUARDRAIL_VISUAL_IDS)[number];

export const hasVisual = (id: string): id is GuardrailVisualId =>
  (GUARDRAIL_VISUAL_IDS as readonly string[]).includes(id);
