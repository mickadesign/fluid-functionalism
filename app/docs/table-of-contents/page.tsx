"use client";

import { Fragment, useRef } from "react";
import { TableOfContents, useHeadings } from "@/registry/default/table-of-contents";
import { ComponentPreview } from "@/lib/docs/ComponentPreview";
import { DocPage, DocSection } from "@/lib/docs/DocPage";
import { PropsTable } from "@/lib/docs/PropsTable";
import { PlaygroundLayout } from "@/lib/docs/playground";
import { TableOfContentsPlayground } from "@/lib/docs/playgrounds/table-of-contents";
import { apiReference } from "@/lib/docs/api/table-of-contents";

const guideCode = `"use client";

import { TableOfContents } from "@/components/ui/table-of-contents";

const sections = [
  { id: "springs", label: "Springs, not durations" },
  { id: "exits", label: "Quick exits" },
  { id: "hover", label: "1 highlight per list" },
  { id: "weight", label: "Weight without reflow" },
];

export default function Guide() {
  return (
    <>
      <article className="typeset mx-auto max-w-md">
        {sections.map((section) => (
          <h2 key={section.id} id={section.id}>{section.label}</h2>
        ))}
      </article>
      <TableOfContents
        className="fixed left-6 top-1/2 -translate-y-1/2"
        items={sections}
      />
    </>
  );
}`;

const handbookCode = `"use client";

import { useRef } from "react";
import { TableOfContents, useHeadings } from "@/components/ui/table-of-contents";

export default function Handbook() {
  const article = useRef<HTMLElement>(null);
  // Every h2 and h3 with an id, kept in step with the article.
  const items = useHeadings(article);
  return (
    <>
      <article ref={article} className="typeset mx-auto max-w-md">
        <h2 id="install">Install</h2>
        <h3 id="requirements">Requirements</h3>
        <h2 id="headings">Your headings</h2>
        <h3 id="levels">Levels</h3>
      </article>
      <TableOfContents
        side="right"
        className="fixed right-6 top-1/2 -translate-y-1/2"
        items={items}
      />
    </>
  );
}`;

const GUIDE = [
  {
    id: "springs",
    label: "Springs, not durations",
    body: [
      "Every motion in Fluid Functionalism runs on a spring, at 1 of 3 speeds from fast to slow.",
      "The bigger the thing that moves, the slower its spring. You pick a tier, never a number of milliseconds.",
    ],
  },
  {
    id: "exits",
    label: "Quick exits",
    body: [
      "What leaves goes faster than it came, on a short tween with no bounce.",
      "A dismissal reads as done, not as the entrance played backwards.",
    ],
  },
  {
    id: "hover",
    label: "1 highlight per list",
    body: [
      "Hover a list and 1 highlight glides from item to item under the pointer.",
      "It never blinks off between rows, so the eye follows 1 thing instead of many.",
    ],
  },
  {
    id: "weight",
    label: "Weight without reflow",
    body: [
      "A selected label gets heavier, and the words around it stay where they were.",
      "A hidden copy at the heavier weight holds the width before the change.",
    ],
  },
  {
    id: "surfaces",
    label: "Surfaces that stack",
    body: [
      "Menus, cards and dialogs sit on a ladder of surfaces, each with its hairline and shadow.",
      "What floats above the page reads as above it, in light and in dark.",
    ],
  },
  {
    id: "flavors",
    label: "2 flavors, 1 API",
    body: [
      "Every component built on a primitive ships on Radix and on Base UI.",
      "Pick 1 per project. The props stay the same.",
    ],
  },
  {
    id: "install",
    label: "1 command each",
    body: [
      "Each component installs with 1 shadcn command and brings its springs, hooks and styles along.",
      "The files land in your project, yours to read and change.",
    ],
  },
  {
    id: "skill",
    label: "A skill for your agent",
    body: [
      "The Fluid Functionalism skill teaches your coding agent the same rules.",
      "What it builds next to these components moves like them.",
    ],
  },
] as const;

const HANDBOOK = [
  { id: "install", level: 2, title: "Install", body: "1 command adds the rail with its springs, its hover highlight and the menus' surface." },
  { id: "requirements", level: 3, title: "Requirements", body: "React 19, Tailwind CSS 4 and motion, like every Fluid Functionalism component." },
  { id: "headings", level: 2, title: "Your headings", body: "Each heading needs an id for its link to point at. Most Markdown renderers add one with rehype-slug." },
  { id: "levels", level: 3, title: "Levels", body: "Your h2 headings get the longest bars, and your h3 headings shorter ones, indented in the list." },
  { id: "long-titles", level: 3, title: "Long titles that do not fit in the list", body: "A heading longer than the list is cut short, and shows whole in a tooltip when you point at it." },
  { id: "placement", level: 2, title: "Placement", body: "Pin the rail in the page margin, 24px from the side and centered on the height of the view." },
  { id: "sticky-header", level: 3, title: "Sticky headers", body: "Give your headings a scroll-margin-top as tall as the header, plus some air. A click lands each heading there, and so do hash links." },
  { id: "panes", level: 3, title: "Scrolling panes", body: "In a pane that scrolls on its own, like this one, the rail finds the pane and scrolls it, and leaves the page and its address alone." },
  { id: "access", level: 2, title: "Keyboard and screen readers", body: "Every bar is a link, so the Tab key and a screen reader reach each section while the rail is closed." },
  { id: "motion", level: 3, title: "Reduced motion", body: "With reduced motion the list fades in place, and a click jumps straight to its section." },
  { id: "try", level: 2, title: "Try it", body: "Scroll this pane and watch the longest bar follow, then rest on the rail and click a section." },
] as const;

function Guide() {
  return (
    <div className="relative h-[420px] w-full">
      <div className="h-full overflow-y-auto px-16 py-10 sm:px-24">
        <article className="typeset mx-auto max-w-md">
          {GUIDE.map((section) => (
            <Fragment key={section.id}>
              <h2 id={`guide-${section.id}`}>{section.label}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </Fragment>
          ))}
        </article>
      </div>
      <TableOfContents
        className="absolute left-6 top-1/2 -translate-y-1/2"
        items={GUIDE.map((section) => ({ id: `guide-${section.id}`, label: section.label }))}
      />
    </div>
  );
}

function Handbook() {
  const article = useRef<HTMLElement>(null);
  const items = useHeadings(article);
  return (
    <div className="relative h-[420px] w-full">
      <div className="h-full overflow-y-auto px-16 py-10 sm:px-24">
        <article ref={article} className="typeset mx-auto max-w-md">
          {HANDBOOK.map((section) => (
            <Fragment key={section.id}>
              {section.level === 2 ? (
                <h2 id={`handbook-${section.id}`}>{section.title}</h2>
              ) : (
                <h3 id={`handbook-${section.id}`}>{section.title}</h3>
              )}
              <p>{section.body}</p>
            </Fragment>
          ))}
        </article>
      </div>
      <TableOfContents
        side="right"
        className="absolute right-6 top-1/2 -translate-y-1/2"
        items={items}
      />
    </div>
  );
}

// ── Playground ───────────────────────────────────────────
// The state + controls live in the shared module (lib/docs/playgrounds) so
// the /demo slide can drive the same sandbox from its pen menu.

function TableOfContentsPlaygroundSection() {
  return (
    <TableOfContentsPlayground>
      {({ preview, controls, code }) => (
        <PlaygroundLayout
          controls={controls}
          preview={
            <ComponentPreview code={code} padding="none" minHeightClass="min-h-[420px]">
              {preview}
            </ComponentPreview>
          }
        />
      )}
    </TableOfContentsPlayground>
  );
}

export default function TableOfContentsDoc() {
  return (
    <DocPage
      title="Table of Contents"
      slug="table-of-contents"
      description="1 bar per heading in the page margin, opening into links on hover."
    >
      <DocSection title="Playground">
        <TableOfContentsPlaygroundSection />
      </DocSection>

      <DocSection title="Basic">
        <p className="text-site-body text-muted-foreground">
          Hover the rail, click a section to scroll there, or scroll and watch the longer bar follow.
        </p>
        <ComponentPreview code={guideCode} padding="none" minHeightClass="min-h-[420px]">
          <Guide />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Headings">
        <p className="text-site-body text-muted-foreground">
          3 bar lengths, 1 per level: <code>useHeadings</code> reads every <code>h2</code> and <code>h3</code> with an <code>id</code> off the article.
        </p>
        <ComponentPreview code={handbookCode} padding="none" minHeightClass="min-h-[420px]">
          <Handbook />
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable groups={apiReference} />
      </DocSection>
    </DocPage>
  );
}
