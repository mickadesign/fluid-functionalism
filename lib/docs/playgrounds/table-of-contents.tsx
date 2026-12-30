"use client";

import { useRef, useState } from "react";
import { EditorContent, Extension, useEditor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { TableOfContents, useHeadings } from "@/components/ui/table-of-contents";
import { PlayField, PlaySelect, PlaygroundPanel } from "@/lib/docs/playground";
import { EXTENSIONS, PLACEHOLDER, editorPropsFor } from "@/lib/docs/typeset-sample";
import { useSizeVariant } from "@/lib/size-context";
import { cn } from "@/lib/utils";
import type { PlaygroundProps } from "./types";

// ── TableOfContents playground ───────────────────────────
// A Markdown file with its rail: the editor of /docs/typography, where
// "# " makes a heading and the document is typed where it is read. The rail
// reads the headings with useHeadings, so a heading typed, renamed or
// deleted is a bar added, relabelled or removed on that keystroke.

interface PlayState {
  side: "left" | "right";
  /** How many heading levels the rail lists, from h1 down. */
  levels: 2 | 3;
}

const DEFAULT_STATE: PlayState = { side: "left", levels: 3 };

const SELECTOR = { 2: "h1, h2", 3: "h1, h2, h3" } as const;

/** The ids the editor gives its headings: their place in the document, so a
 *  heading keeps its id while it is renamed. */
const ID = "toc";

// The editor writes plain headings, and a link needs an id to point at.
// Rendered Markdown gets its ids from the renderer (rehype-slug); here they
// are drawn on as decorations, which leaves the document itself untouched.
const HeadingIds = Extension.create({
  name: "headingIds",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("headingIds"),
        props: {
          decorations(state) {
            const marks: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.type.name !== "heading") return;
              marks.push(
                Decoration.node(pos, pos + node.nodeSize, { id: `${ID}-${marks.length}` })
              );
            });
            return DecorationSet.create(state.doc, marks);
          },
        },
      }),
    ];
  },
});

const PLAY_EXTENSIONS = [...EXTENSIONS, HeadingIds];

const BLOCKS: [tag: "h1" | "h2" | "h3" | "p", text: string][] = [
  ["h1", "Table of contents"],
  ["p", "1 bar per heading, in the margin of your page. Rest the pointer on the rail and the bars open into links."],
  ["h2", "Why a rail"],
  ["p", "A list of links takes a column. A rail takes 16px, so your text keeps the page and its outline stays in sight."],
  ["h3", "Where you are"],
  ["p", "The section you read has the darkest bar. It glides along as you scroll, and a fast scroll still lights every bar it passes."],
  ["h3", "Where you go"],
  ["p", "The list opens around the row under your pointer, so what you point at is what you click. A click takes you there and folds the list away."],
  ["h2", "How it moves"],
  ["p", "Every motion runs on the library's springs: 3 speeds, picked by how far a thing travels."],
  ["h3", "Opening"],
  ["p", "The list grows out of the rail as 1 piece, its text scaling with the card, while the bars fade on their own lines."],
  ["h3", "Hover"],
  ["p", "1 highlight glides from row to row under your pointer, like in every list of Fluid Functionalism."],
  ["h2", "Long pages"],
  ["p", "With more headings than the view holds, the rail keeps to the view and fades at an edge with more past it."],
  ["h2", "Your headings"],
  ["p", "<code>useHeadings</code> reads them off the page as you type. Rename this one and its bar follows on the same keystroke."],
  ["h2", "Fluid Functionalism"],
  ["p", "A library of components where every change moves in a way that explains it. This one installs with 1 command and brings its springs along."],
];

/** The file as HTML, headings numbered the way the editor will number them:
 *  the copy drawn before the editor loads already carries its rail. */
const CONTENT = (() => {
  let heading = 0;
  return BLOCKS.map(([tag, text]) =>
    tag === "p" ? `<p>${text}</p>` : `<${tag} id="${ID}-${heading++}">${text}</${tag}>`
  ).join("");
})();

function pick<T>(options: readonly T[]): T {
  return options[Math.floor(Math.random() * options.length)];
}

export function buildTableOfContentsPlaygroundCode(o: PlayState): string {
  return [
    `"use client";`,
    ``,
    `import { useRef } from "react";`,
    `import { TableOfContents, useHeadings } from "./components";`,
    ``,
    `export default function Doc({ children }: { children: React.ReactNode }) {`,
    `  const article = useRef<HTMLElement>(null);`,
    `  // Every listed heading with an id, kept in step as the file changes.`,
    `  const items = useHeadings(article, "${SELECTOR[o.levels]}");`,
    `  return (`,
    `    <>`,
    `      {/* The rendered Markdown file. Its headings need an id:`,
    `          rehype-slug adds one to each. */}`,
    `      <article ref={article} className="typeset mx-auto max-w-md">`,
    `        {children}`,
    `      </article>`,
    `      <TableOfContents`,
    `        className="fixed ${o.side}-6 top-1/2 -translate-y-1/2"`,
    ...(o.side === "right" ? [`        side="right"`] : []),
    `        items={items}`,
    `      />`,
    `    </>`,
    `  );`,
    `}`,
  ].join("\n");
}

function Stage({ side, levels, fill = false }: PlayState & { fill?: boolean }) {
  const article = useRef<HTMLDivElement>(null);
  const items = useHeadings(article, SELECTOR[levels]);
  const typesetCompact = useSizeVariant() === "compact";
  const [editorProps] = useState(() => editorPropsFor("Markdown file"));
  const editor = useEditor({
    extensions: PLAY_EXTENSIONS,
    content: CONTENT,
    // Rendered on the client only; the static copy below covers SSR.
    immediatelyRender: false,
    editorProps,
  });
  const rail = (
    <TableOfContents
      side={side}
      className={cn(
        "absolute top-1/2 -translate-y-1/2",
        fill && "pointer-events-auto",
        side === "left" ? "left-6" : "right-6"
      )}
      items={items}
    />
  );
  return (
    <div className={cn("relative w-full", fill ? "h-full" : "h-[420px]")}>
      <div
        className={cn(
          "h-full overflow-y-auto",
          fill ? "px-12 py-16" : "px-16 py-10 sm:px-24"
        )}
      >
        <div
          ref={article}
          className={cn(
            "typeset mx-auto max-w-md cursor-text",
            typesetCompact && "typeset-compact",
            PLACEHOLDER
          )}
        >
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            // Our own constant sample, never user input.
            <div className="tiptap ProseMirror" dangerouslySetInnerHTML={{ __html: CONTENT }} />
          )}
        </div>
      </div>
      {fill ? (
        // The page scrolls edge to edge; the rail keeps to the text column's
        // margin, where it sits on a real page.
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-full max-w-[35rem] -translate-x-1/2">
          {rail}
        </div>
      ) : (
        rail
      )}
    </div>
  );
}

export function TableOfContentsPlayground({ children }: PlaygroundProps) {
  const [state, setState] = useState<PlayState>(DEFAULT_STATE);
  const set = <K extends keyof PlayState>(key: K, value: PlayState[K]) =>
    setState((prev) => ({ ...prev, [key]: value }));

  const randomize = () =>
    setState({
      side: pick(["left", "right"] as const),
      levels: pick([2, 3, 3] as const),
    });

  const controls = (
    <PlaygroundPanel onShuffle={randomize}>
      <PlayField label="Side">
        <PlaySelect
          value={state.side}
          onChange={(v) => set("side", v as PlayState["side"])}
          options={[
            { value: "left", label: "Left" },
            { value: "right", label: "Right" },
          ]}
        />
      </PlayField>
      <PlayField label="Levels">
        <PlaySelect
          value={String(state.levels)}
          onChange={(v) => set("levels", Number(v) as PlayState["levels"])}
          options={[
            { value: "2", label: "2" },
            { value: "3", label: "3" },
          ]}
        />
      </PlayField>
    </PlaygroundPanel>
  );

  return children({
    preview: <Stage {...state} />,
    demoPreview: <Stage {...state} fill />,
    demoFill: true,
    controls,
    code: buildTableOfContentsPlaygroundCode(state),
  });
}
