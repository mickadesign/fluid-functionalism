// The API reference of /docs/number-field: its PropsTable and the API
// section of /docs/number-field.md both read these, so the two cannot drift.
import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const numberFieldProps: PropDef[] = [
  { name: "value", type: "number | null", description: "The value, controlled. null is an empty field." },
  { name: "defaultValue", type: "number | null", default: "null", description: "The starting value, uncontrolled." },
  { name: "onValueChange", type: "(value: number | null) => void", description: "Called after a step, a scrub, or a committed edit (blur or Enter)." },
  { name: "min / max", type: "number", description: "Bounds. Values clamp to them, the matching button disables at each, and Home / End jump to them." },
  { name: "step", type: "number", default: "1", description: "One arrow key or button press. 0.01 by default for a percent format. Steps land on the step's grid." },
  { name: "largeStep", type: "number", default: "step × 10", description: "The step with Shift held, and on PageUp / PageDown." },
  { name: "smallStep", type: "number", default: "step / 10", description: "The step with Alt held." },
  { name: "format", type: "Intl.NumberFormatOptions", description: "How the value shows: currency, percent, units, fraction digits. Typed text is read back the same way." },
  { name: "locale", type: "string", default: '"en-US"', description: "The locale for formatting and parsing. Fixed by default so server and browser render the same text." },
  { name: "size", type: '"default" | "compact"', description: "Pins the field to one step of the size ladder. Omitted, it follows the surrounding SizeProvider." },
  { name: "steppers", type: "boolean", default: "true", description: "Shows the minus and plus buttons." },
  { name: "disabled", type: "boolean", default: "false", description: "Dims the field and stops every way of changing it." },
  { name: "readOnly", type: "boolean", default: "false", description: "Shows the value but takes no edits, steps or scrubs." },
  { name: "id", type: "string", description: "The input's id, for a FieldLabel's htmlFor." },
  { name: "name", type: "string", description: "Submits the value with a form, through a hidden input." },
  { name: "aria-label / aria-invalid / placeholder", type: "string | boolean", description: "Passed to the input, like on Input." },
  { name: "children", type: "ReactNode", description: "Parts to compose. Omitted, the field renders a NumberFieldGroup alone." },
];

export const numberFieldScrubAreaProps: PropDef[] = [
  { name: "pixelsPerStep", type: "number", default: "4", description: "Pixels of sideways drag per step. Shift and Alt change the step mid-drag." },
  { name: "children", type: "ReactNode", description: "The label text. A click without a drag focuses the input." },
];

export const numberFieldGroupProps: PropDef[] = [
  { name: "children", type: "ReactNode", description: "Replaces the default input and buttons, for a custom layout." },
  { name: "className", type: "string", description: "Extra classes for the wrapper." },
];

export const numberFieldInputProps: PropDef[] = [
  { name: "...props", type: "InputHTMLAttributes", description: "Native input attributes, minus value and type, which the field owns." },
];

export const numberFieldStepperProps: PropDef[] = [
  { name: "children", type: "ReactNode", description: "Replaces the minus or plus icon." },
  { name: "className", type: "string", description: "Extra classes for the button." },
];

/** The page's tables in page order, titled as on the page. */
export const apiReference: ApiTable[] = [
  { title: "NumberField", props: numberFieldProps },
  { title: "NumberFieldScrubArea", props: numberFieldScrubAreaProps },
  { title: "NumberFieldGroup", props: numberFieldGroupProps },
  { title: "NumberFieldInput", props: numberFieldInputProps },
  { title: "NumberFieldDecrement / NumberFieldIncrement", props: numberFieldStepperProps },
];
