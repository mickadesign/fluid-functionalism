// The API reference of /docs/kbd: its PropsTable and the API section of
// /docs/kbd.md both read these, so the two cannot drift.
import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const kbdProps: PropDef[] = [
  { name: "tone", type: '"default" | "inverted"', default: '"default"', description: "inverted is the cap for a dark surface: a tooltip, a toast, a primary button." },
  { name: "children", type: "ReactNode", description: "The key. Glyphs (⌘ ↵ ←) draw in the sans face at letter size." },
];

export const kbdGroupProps: PropDef[] = [
  { name: "keys", type: "string | string[]", description: 'The combo. "mod+shift+p" draws ⌘⇧P on a Mac and Ctrl Shift P elsewhere; "⌘K" draws as written; an array draws each entry as one cap.' },
  { name: "tone", type: '"default" | "inverted"', default: '"default"', description: "Passed to every cap." },
];

export const useKeyboardShortcutProps: PropDef[] = [
  { name: "shortcut", type: "string | null", description: 'The combo, in the same syntax as KbdGroup. null listens for nothing.' },
  { name: "handler", type: "(event: KeyboardEvent) => void", description: "Runs on the press. The browser's default for the combo is prevented." },
  { name: "options.enabled", type: "boolean", default: "true", description: "Stops listening while false." },
  { name: "options.scope", type: "RefObject<HTMLElement>", description: "Listens only while focus is inside this element. Without it the combo answers anywhere except inside a data-keyboard-scope region." },
  { name: "options.repeat", type: "boolean", default: "false", description: "Fires again while the key is held and repeating." },
];

/** The page's tables in page order, titled as on the page. */
export const apiReference: ApiTable[] = [
  { title: "Kbd", props: kbdProps },
  { title: "KbdGroup", props: kbdGroupProps },
  { title: "useKeyboardShortcut", props: useKeyboardShortcutProps },
];
