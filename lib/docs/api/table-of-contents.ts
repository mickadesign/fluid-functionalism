import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const tableOfContentsProps: PropDef[] = [
  { name: "items", type: "TableOfContentsItem[]", description: "The sections, in page order." },
  { name: "side", type: "\"left\" | \"right\"", default: "\"left\"", description: "The margin the rail sits in. The list opens toward the text." },
  { name: "activeId", type: "string | null", description: "The current section, when you track it yourself. Leave it out and the rail follows the scroll; null marks none." },
  { name: "onActiveChange", type: "(id: string | null) => void", description: "Runs when the current section changes." },
];

export const tableOfContentsItemProps: PropDef[] = [
  { name: "id", type: "string", description: "The heading's id. A click lands the heading at its scroll-margin-top, or 24px below the top without one." },
  { name: "label", type: "ReactNode", description: "The heading's text. A string cut short shows whole in a tooltip." },
  { name: "level", type: "1 | 2 | 3", default: "1", description: "A shorter bar and a deeper indent for each level down." },
];

export const useHeadingsProps: PropDef[] = [
  { name: "container", type: "RefObject<HTMLElement | null>", description: "The element holding the headings." },
  { name: "selector", type: "string", default: "\"h2, h3\"", description: "Which headings to list." },
];

export const apiReference: ApiTable[] = [
  { title: "TableOfContents", props: tableOfContentsProps },
  { title: "TableOfContentsItem", props: tableOfContentsItemProps },
  { title: "useHeadings", description: "Lists the headings inside an element that have an id and some text, levels counted from the highest, and keeps the list in step as the content changes.", props: useHeadingsProps },
];
