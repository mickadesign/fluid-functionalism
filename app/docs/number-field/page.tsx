"use client";

import { useState } from "react";
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldScrubArea,
} from "@/registry/default/number-field";
import { Field, FieldDescription, FieldLabel } from "@/registry/default/field";
import { ComponentPreview } from "@/lib/docs/ComponentPreview";
import { PropsTable } from "@/lib/docs/PropsTable";
import { DocPage, DocSection } from "@/lib/docs/DocPage";
import { apiReference } from "@/lib/docs/api/number-field";

const basicCode = `import { NumberField } from "./components";

<NumberField defaultValue={3} min={1} aria-label="Seats" />`;

const fieldCode = `import { Field, FieldDescription, FieldLabel, NumberField } from "./components";

<Field>
  <FieldLabel htmlFor="seats">Seats</FieldLabel>
  <NumberField id="seats" defaultValue={5} min={1} max={50} />
  <FieldDescription>One seat per person who edits.</FieldDescription>
</Field>`;

const scrubCode = `import { NumberField, NumberFieldGroup, NumberFieldScrubArea } from "./components";

<NumberField defaultValue={200} min={0} max={1000} step={10} format={{ style: "unit", unit: "millisecond" }}>
  <NumberFieldScrubArea>Duration</NumberFieldScrubArea>
  <NumberFieldGroup />
</NumberField>`;

const formatCode = `<NumberField defaultValue={24} min={0} step={1}
  format={{ style: "currency", currency: "USD" }} aria-label="Price" />
<NumberField defaultValue={0.25} min={0} max={1}
  format={{ style: "percent" }} aria-label="Opacity" />
<NumberField defaultValue={200} min={0} step={50}
  format={{ style: "unit", unit: "millisecond" }} aria-label="Duration" />`;

const boundsCode = `const [radius, setRadius] = useState<number | null>(8);

<NumberField value={radius} onValueChange={setRadius}
  min={0} max={24} step={2} aria-label="Corner radius" />`;

const statesCode = `<NumberField defaultValue={4} disabled aria-label="Columns" />
<NumberField defaultValue={2} steppers={false} aria-label="Rows" />`;

function ControlledBounds() {
  const [radius, setRadius] = useState<number | null>(8);
  return (
    <div className="flex w-full max-w-44 flex-col gap-2">
      <NumberField value={radius} onValueChange={setRadius} min={0} max={24} step={2} aria-label="Corner radius" />
      <p className="text-[13px] text-muted-foreground tabular-nums">
        Value: {radius == null ? "empty" : radius}
      </p>
    </div>
  );
}

export default function NumberFieldDoc() {
  return (
    <DocPage
      title="NumberField"
      slug="number-field"
      description="A numeric field in the Input’s hairline, with steppers, a scrub label and Intl formatting."
    >
      <DocSection title="Basic">
        <ComponentPreview code={basicCode}>
          <div className="w-full max-w-44">
            <NumberField defaultValue={3} min={1} aria-label="Seats" />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="With Field">
        <ComponentPreview code={fieldCode}>
          <div className="w-full max-w-44">
            <Field>
              <FieldLabel htmlFor="number-field-seats">Seats</FieldLabel>
              <NumberField id="number-field-seats" defaultValue={5} min={1} max={50} />
              <FieldDescription>One seat per person who edits.</FieldDescription>
            </Field>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Scrub label">
        <p className="text-site-body text-muted-foreground">
          Drag the label sideways to change the value, one step every 4px. Hold Shift for steps of ten, Alt for tenths.
        </p>
        <ComponentPreview code={scrubCode}>
          <div className="w-full max-w-44">
            <NumberField defaultValue={200} min={0} max={1000} step={10} format={{ style: "unit", unit: "millisecond" }}>
              <NumberFieldScrubArea>Duration</NumberFieldScrubArea>
              <NumberFieldGroup />
            </NumberField>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Format">
        <p className="text-site-body text-muted-foreground">
          3 formats from Intl.NumberFormat. Typed text is read back the same way, so $1,200 and 25% both parse.
        </p>
        <ComponentPreview code={formatCode}>
          <div className="flex w-full max-w-44 flex-col gap-3">
            <NumberField defaultValue={24} min={0} format={{ style: "currency", currency: "USD" }} aria-label="Price" />
            <NumberField defaultValue={0.25} min={0} max={1} format={{ style: "percent" }} aria-label="Opacity" />
            <NumberField defaultValue={200} min={0} step={50} format={{ style: "unit", unit: "millisecond" }} aria-label="Duration" />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Min, max and step">
        <p className="text-site-body text-muted-foreground">
          Steps land on the step&apos;s grid, and each button disables at its bound. Home and End jump to the bounds.
        </p>
        <ComponentPreview code={boundsCode}>
          <ControlledBounds />
        </ComponentPreview>
      </DocSection>

      <DocSection title="States">
        <ComponentPreview code={statesCode}>
          <div className="flex w-full max-w-44 flex-col gap-3">
            <NumberField defaultValue={4} disabled aria-label="Columns" />
            <NumberField defaultValue={2} steppers={false} aria-label="Rows" />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable groups={apiReference} />
      </DocSection>
    </DocPage>
  );
}
