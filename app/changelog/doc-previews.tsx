"use client";

import { ArrowLeft, ArrowRight, Link, Mail, RotateCw, Share } from "lucide-react";
import { Checkbox } from "@/components/flavored/checkbox";
import { CodeBlock } from "@/registry/default/code-block";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/registry/default/context-menu";
import {
  DropdownSeparator,
  DropdownSub,
  DropdownSubContent,
  DropdownSubTrigger,
} from "@/components/flavored/dropdown";
import { MenuItem } from "@/registry/default/menu-item";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/default/field";
import { Input } from "@/registry/default/input";
import { Textarea } from "@/registry/default/textarea";

// ---------------------------------------------------------------------------
// Previews for New entries whose component has no Showcase tile: each one is
// the first demo of its doc page, sized for the changelog stage. Ids carry a
// `cl-` prefix so they never meet the doc pages' own.
// ---------------------------------------------------------------------------

export function CheckboxPreview() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-5">
      <Field orientation="horizontal">
        <Checkbox id="cl-cb-terms" />
        <FieldLabel htmlFor="cl-cb-terms">Accept terms and conditions</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Checkbox id="cl-cb-updates" defaultChecked />
        <FieldContent>
          <FieldLabel htmlFor="cl-cb-updates">Product updates</FieldLabel>
          <FieldDescription>One email a month, never more.</FieldDescription>
        </FieldContent>
      </Field>
    </div>
  );
}

const SAMPLE = `export function Greeting({ name }: { name: string }) {
  return <p>Hello, {name}.</p>;
}`;

export function CodeBlockPreview() {
  return (
    <div className="w-full max-w-[480px]">
      <CodeBlock title="greeting.tsx" code={SAMPLE} lineNumbers />
    </div>
  );
}

export function ContextMenuPreview() {
  return (
    <div className="w-full max-w-sm">
      <ContextMenu>
        <ContextMenuTrigger className="grid h-40 select-none place-items-center rounded-[var(--shape-input-radius,8px)] border border-dashed border-border text-site-body text-muted-foreground">
          Right-click here
        </ContextMenuTrigger>
        <ContextMenuContent className="w-56">
          <MenuItem index={0} icon={ArrowLeft} label="Back" />
          <MenuItem index={1} icon={ArrowRight} label="Forward" disabled />
          <MenuItem index={2} icon={RotateCw} label="Reload" />
          <DropdownSeparator />
          <DropdownSub>
            <DropdownSubTrigger index={3} icon={Share} label="Share" />
            <DropdownSubContent>
              <MenuItem index={0} icon={Link} label="Copy link" />
              <MenuItem index={1} icon={Mail} label="Email" />
            </DropdownSubContent>
          </DropdownSub>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}

export function FieldPreview() {
  return (
    <div className="w-full max-w-sm">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="cl-field-username">Username</FieldLabel>
          <Input id="cl-field-username" placeholder="ada" />
          <FieldDescription>Choose a unique username for your account.</FieldDescription>
        </Field>
        <Field data-invalid>
          <FieldLabel htmlFor="cl-field-email">Email</FieldLabel>
          <Input id="cl-field-email" type="email" defaultValue="ada@" aria-invalid />
          <FieldError>Enter a valid email address.</FieldError>
        </Field>
      </FieldGroup>
    </div>
  );
}

export function InputPreview() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <Input type="email" placeholder="you@company.com" aria-label="Email" />
      <Input type="number" defaultValue={2} aria-label="Seats" />
    </div>
  );
}

export function TextareaPreview() {
  return (
    <div className="w-full max-w-sm">
      <Textarea placeholder="Type your message here." aria-label="Message" />
    </div>
  );
}
