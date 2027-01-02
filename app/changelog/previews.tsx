"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { usePreviewPlayback } from "@/lib/docs/preview-playback";

// ---------------------------------------------------------------------------
// What a New entry shows under its sentence: the live component, the same
// preview its Showcase tile renders, or the system page's own demo. A slug
// with neither (a page-less change) shows its text alone.
//
// Every preview loads lazily, in its own client-only chunk, once its stage
// nears the viewport: the page's first load carries none of them.
// ---------------------------------------------------------------------------

/** The slugs `previewMap` in app/components/bento-previews.tsx covers,
 *  listed here so the page knows which entries get a stage without loading
 *  the previews. tests/changelog.test.ts holds the two lists equal. */
export const SHOWCASE_PREVIEW_SLUGS = new Set([
  "accordion",
  "ask-user-questions",
  "autocomplete",
  "badge",
  "banner",
  "breadcrumb",
  "button",
  "calendar",
  "card",
  "carousel-dots",
  "chat-message",
  "checkbox-group",
  "color-picker",
  "combobox",
  "command-menu",
  "data-table",
  "date-picker",
  "dialog",
  "dropdown",
  "input-copy",
  "input-group",
  "input-message",
  "kbd",
  "music-player",
  "number-field",
  "radio-group",
  "select",
  "sidebar",
  "slider",
  "switch",
  "table",
  "table-of-contents",
  "tabs",
  "thinking-indicator",
  "thinking-steps",
  "toolbar",
  "tooltip",
]);

const ShowcasePreview = dynamic(
  () =>
    import("@/app/components/bento-previews").then(({ previewMap }) => {
      function ShowcasePreview({ slug }: { slug: string }) {
        const Preview = previewMap[slug];
        return Preview ? <Preview /> : null;
      }
      return ShowcasePreview;
    }),
  { ssr: false }
);

const FluidHoverPreview = dynamic(
  () =>
    import("@/app/docs/fluid-hover/demos").then(({ PlainVsFluidPreview }) => {
      function FluidHoverPreview() {
        return <PlainVsFluidPreview paused={!usePreviewPlayback()} />;
      }
      return FluidHoverPreview;
    }),
  { ssr: false }
);

const SizesPreview = dynamic(() => import("@/app/docs/sizes/toolbar-demo").then((m) => m.ToolbarDemo), {
  ssr: false,
});

const SkillPreview = dynamic(() => import("@/app/docs/skill/examples").then((m) => m.TabsExample), {
  ssr: false,
});

const docPreview = (name: "CheckboxPreview" | "CodeBlockPreview" | "ContextMenuPreview" | "FieldPreview" | "InputPreview" | "TextareaPreview") =>
  dynamic(() => import("@/app/changelog/doc-previews").then((m) => m[name]), { ssr: false });

/** The DataTable as its doc page opens it: the playground's table in its
 *  default preset, without the rail of controls. */
const DataTablePreview = dynamic(
  () =>
    import("@/lib/docs/playgrounds/data-table").then(({ DataTablePlayground }) => {
      function DataTablePreview() {
        return <DataTablePlayground urlSync={false}>{({ demoPreview }) => demoPreview}</DataTablePlayground>;
      }
      return DataTablePreview;
    }),
  { ssr: false }
);

/** Previews taken from a component's doc page instead of the Showcase: the
 *  first demo of the page for components with no tile
 *  (app/changelog/doc-previews.tsx), and the DataTable's playground table
 *  in place of its smaller tile. */
const DOC_PREVIEWS: Record<string, ComponentType> = {
  checkbox: docPreview("CheckboxPreview"),
  "code-block": docPreview("CodeBlockPreview"),
  "context-menu": docPreview("ContextMenuPreview"),
  "data-table": DataTablePreview,
  field: docPreview("FieldPreview"),
  input: docPreview("InputPreview"),
  textarea: docPreview("TextareaPreview"),
};

/** System pages have no Showcase tile: their own page's demo stands in. */
const SYSTEM_PREVIEWS: Record<string, ComponentType> = {
  "fluid-hover": FluidHoverPreview,
  sizes: SizesPreview,
  skill: SkillPreview,
};

export function hasPreview(slug: string): boolean {
  return SHOWCASE_PREVIEW_SLUGS.has(slug) || slug in SYSTEM_PREVIEWS || slug in DOC_PREVIEWS;
}

/** The preview for a slug, fetched the first time it renders. */
export function ChangelogPreview({ slug }: { slug: string }) {
  const Own = SYSTEM_PREVIEWS[slug] ?? DOC_PREVIEWS[slug];
  return Own ? <Own /> : <ShowcasePreview slug={slug} />;
}

/** Stage padding by slug, where a preview needs more room than the default
 *  px-6 py-12 leaves (the Showcase grid's overrides, same reasons). */
export const STAGE_PADDING: Record<string, string> = {
  sidebar: "px-4 py-8",
  card: "px-6 py-5",
  "command-menu": "px-6 py-8",
  "data-table": "px-4 py-8 sm:px-6",
  "fluid-hover": "px-6 py-8",
  sizes: "px-6 py-8",
  skill: "px-4 py-6",
};

/** The previews that animate by themselves, and so read
 *  usePreviewPlayback(): the changelog gives these a Play / Pause button. */
export const ANIMATED_PREVIEWS = new Set(["carousel-dots", "fluid-hover", "skill"]);
