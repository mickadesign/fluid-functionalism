// The API reference of /docs/autocomplete: its PropsTable and the API
// section of /docs/autocomplete.md both read these, so the two cannot drift.
import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const autocompleteProps: PropDef[] = [
  { name: "items", type: "(string | { value, label })[]", description: "The suggestions. An object's `label` is what fills the field." },
  { name: "value", type: "string", description: "The typed text, controlled." },
  { name: "defaultValue", type: "string", default: '""', description: "The typed text at first, uncontrolled." },
  { name: "onValueChange", type: "(value: string) => void", description: "Called on every keystroke and when a suggestion fills the field." },
  { name: "filter", type: "((item, query) => boolean) | null", description: "Matches a suggestion against the text. Defaults to a case-insensitive contains, with labels that start with the text first. `null` shows `items` as given." },
  { name: "limit", type: "number", description: "Shows at most this many rows. AutocompleteStatus counts the rest." },
  { name: "inlineComplete", type: "boolean", default: "true", description: "Draws the rest of the best suggestion after the caret with a Tab cap. Tab or → takes it." },
  { name: "loading", type: "boolean", default: "false", description: "Results are on their way: the field's icon turns into a spinner after 150ms, the input reports aria-busy, and the list waits closed until a row is in." },
  { name: "disabled", type: "boolean", default: "false", description: "Dims the field and drops its pointer events." },
  { name: "open", type: "boolean", description: "Whether the list is open. Leave it out and the field opens it on typing, a click or an arrow key; set it to show the list without typing." },
  { name: "defaultOpen", type: "boolean", default: "false", description: "The list's first open state, uncontrolled." },
  { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when the field asks to open or close the list." },
  { name: "size", type: '"default" | "compact"', description: "Pins the field and the list to one step of the size ladder." },
];

export const inputProps: PropDef[] = [
  { name: "icon", type: "IconComponent", description: "Leading icon. It darkens while the field has focus." },
  { name: "placeholder", type: "string", default: '"Search…"', description: "Shown while the field is empty." },
  { name: "error", type: "boolean", default: "false", description: "Tints the hairline red until the field is focused." },
  { name: "clearable", type: "boolean", default: "false", description: "Adds a ✕ that empties the field. Its slot is always reserved, so the field never changes width." },
  { name: "...props", type: "InputHTMLAttributes", description: "Any native input attribute: name, aria-label, onKeyDown." },
];

export const contentProps: PropDef[] = [
  { name: "side", type: '"top" | "right" | "bottom" | "left"', default: '"bottom"', description: "Where the list opens. It flips when there is no room." },
  { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: "How the list lines up with the field." },
  { name: "sideOffset", type: "number", default: "6", description: "Gap between the field and the list, in px." },
  { name: "collisionBoundary", type: "Element | null", description: "Keeps the list inside this element's box rather than the window's." },
  { name: "collisionPadding", type: "number", default: "0", description: "Space kept from the boundary's edges, in px." },
  { name: "avoidCollisions", type: "boolean", default: "true", description: "Flip to the other side when the list would run out of room. Off pins it to `side`." },
];

export const listProps: PropDef[] = [
  { name: "children", type: "(item, index) => ReactNode", description: "Renders a row per suggestion. Omitted, each row is an AutocompleteItem with the match drawn heavier." },
];

export const itemProps: PropDef[] = [
  { name: "value", type: "string", description: "The suggestion's value: a string item itself, or an object's `value`." },
  { name: "icon", type: "IconComponent", description: "Leading icon in the row." },
  { name: "disabled", type: "boolean", default: "false", description: "Skips the row for the pointer and the keyboard." },
  { name: "children", type: "ReactNode", description: "Replaces the label, which by default draws the typed text heavier." },
];

export const emptyProps: PropDef[] = [
  { name: "children", type: "ReactNode", description: "Shown in place of the rows while nothing matches and nothing is loading." },
];

export const statusProps: PropDef[] = [
  { name: "loadingLabel", type: "ReactNode", description: "A line shown with a spinner while `loading` and rows are already on show. Off by default: the field's spinner says it." },
  { name: "moreLabel", type: "(hiddenCount: number) => ReactNode", default: "(n) => `${n} more`", description: "The line under a list cut by `limit`." },
  { name: "children", type: "ReactNode", description: "Replaces both lines with your own." },
];

export const matchProps: PropDef[] = [
  { name: "text", type: "string", description: "The label to draw." },
  { name: "query", type: "string", description: "The typed text. Where it matches, the label is drawn semibold." },
];

/** The page's tables in page order, titled as on the page. */
export const apiReference: ApiTable[] = [
  { title: "Autocomplete", description: "The root: suggestions, the typed text and how they match.", props: autocompleteProps, collapsed: false },
  { title: "AutocompleteInput", description: "The field, with the inline completion.", props: inputProps, collapsed: false },
  { title: "AutocompleteContent", description: "The popup the list opens in.", props: contentProps, collapsed: true },
  { title: "AutocompleteList", description: "One row per suggestion.", props: listProps, collapsed: true },
  { title: "AutocompleteItem", description: "A suggestion row.", props: itemProps, collapsed: true },
  { title: "AutocompleteEmpty", description: "The line shown when nothing matches.", props: emptyProps, collapsed: true },
  { title: "AutocompleteStatus", description: "The N more line under the rows.", props: statusProps, collapsed: true },
  { title: "AutocompleteMatch", description: "A label with the typed text drawn heavier, for custom rows.", props: matchProps, collapsed: true },
];
