// The API reference of /docs/toolbar: its PropsTable and the API section of
// /docs/toolbar.md both read these, so the two cannot drift.
import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const toolbarProps: PropDef[] = [
  { name: "aria-label", type: "string", description: "Names the toolbar for assistive tech. Give every toolbar one." },
  { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Stacks the items and picks the arrow keys: Left and Right, or Up and Down." },
  { name: "loop", type: "boolean", default: "true", description: "Arrowing past the last item returns to the first, and back." },
  { name: "variant", type: '"outline" | "ghost"', default: '"outline"', description: "outline draws a hairline frame 4px around the items. ghost draws nothing, for a toolbar inside another surface." },
  { name: "size", type: '"default" | "compact"', default: "from SizeProvider", description: "Pins every item to one ladder step: 36px or 28px." },
  { name: "tooltipSide", type: '"top" | "right" | "bottom" | "left"', default: '"top", "right" when vertical', description: "The one side every tooltip in the toolbar opens on, so the shared bubble never glides across the buttons." },
  { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the role=\"toolbar\" element, which holds the fluid hover scope." },
];

export const toolbarButtonProps: PropDef[] = [
  { name: "label", type: "string", description: "Makes it an icon button: its accessible name and its tooltip, with the icon as children. Leave it out for a text button." },
  { name: "shortcut", type: "string | string[]", description: "Key caps in the tooltip of an icon button, or at the end of a text button. Shows only: bind the keys yourself." },
  { name: "render", type: "ReactElement", description: "Element to render instead of <button>, such as a link: render={<a href=\"/help\" />}." },
  { name: "...props", type: "ButtonProps", description: "Every Button prop but variant and size: leadingIcon, trailingIcon, loading, disabled, onClick. The toolbar sets a ghost button on its size step." },
];

export const toolbarToggleProps: PropDef[] = [
  { name: "pressed", type: "boolean", description: "Controlled pressed state, for a toggle outside a typed ToolbarGroup." },
  { name: "defaultPressed", type: "boolean", default: "false", description: "Uncontrolled initial state." },
  { name: "onPressedChange", type: "(pressed: boolean) => void", description: "Called with the new state on each press." },
  { name: "value", type: "string", description: "Its value inside a ToolbarGroup with a type. The group holds the state." },
  { name: "...props", type: "ToolbarButtonProps", description: "label, shortcut and every ToolbarButton prop." },
];

export const toolbarGroupProps: PropDef[] = [
  { name: "type", type: '"single" | "multiple"', description: "Omitted, the group only names its items. single presses one toggle at a time (role=\"radiogroup\"), multiple any number." },
  { name: "value", type: "string | string[]", description: "Controlled value: a string for single, an array for multiple." },
  { name: "defaultValue", type: "string | string[]", description: "Uncontrolled initial value." },
  { name: "onValueChange", type: "(value) => void", description: "Called with the new value. A single group never empties: pressing the pressed toggle keeps it." },
  { name: "aria-label", type: "string", description: "Names the group, such as \"Alignment\"." },
];

export const toolbarSeparatorProps: PropDef[] = [
  { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "A role=\"separator\" hairline, 20px long (16px compact) with 4px either side, turned to match the toolbar." },
];

/** The page's tables in page order, titled as on the page. */
export const apiReference: ApiTable[] = [
  { title: "Toolbar", props: toolbarProps },
  { title: "ToolbarButton", props: toolbarButtonProps },
  { title: "ToolbarToggle", props: toolbarToggleProps },
  { title: "ToolbarGroup", props: toolbarGroupProps },
  { title: "ToolbarSeparator", props: toolbarSeparatorProps },
];
