"use client";

import { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Eraser,
  Italic,
  Link2,
  MousePointer2,
  Pencil,
  Redo2,
  Square,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggle,
} from "@/registry/default/toolbar";
import {
  DropdownMenu,
  DropdownTrigger,
  DropdownContent,
} from "@/components/flavored/dropdown";
import { MenuItem } from "@/registry/default/menu-item";
import { ComponentPreview } from "@/lib/docs/ComponentPreview";
import { PropsTable } from "@/lib/docs/PropsTable";
import { DocPage, DocSection } from "@/lib/docs/DocPage";
import { apiReference } from "@/lib/docs/api/toolbar";

const basicCode = `import {
  Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator, ToolbarToggle,
} from "./components";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Italic, Link2, Redo2, Underline, Undo2,
} from "lucide-react";

<Toolbar aria-label="Formatting">
  <ToolbarButton label="Undo" shortcut="⌘Z"><Undo2 /></ToolbarButton>
  <ToolbarButton label="Redo" shortcut="⇧⌘Z"><Redo2 /></ToolbarButton>
  <ToolbarSeparator />
  <ToolbarGroup type="multiple" aria-label="Style">
    <ToolbarToggle value="bold" label="Bold" shortcut="⌘B"><Bold /></ToolbarToggle>
    <ToolbarToggle value="italic" label="Italic" shortcut="⌘I"><Italic /></ToolbarToggle>
    <ToolbarToggle value="underline" label="Underline" shortcut="⌘U"><Underline /></ToolbarToggle>
  </ToolbarGroup>
  <ToolbarSeparator />
  <ToolbarGroup type="single" defaultValue="left" aria-label="Alignment">
    <ToolbarToggle value="left" label="Align left"><AlignLeft /></ToolbarToggle>
    <ToolbarToggle value="center" label="Align center"><AlignCenter /></ToolbarToggle>
    <ToolbarToggle value="right" label="Align right"><AlignRight /></ToolbarToggle>
  </ToolbarGroup>
  <ToolbarSeparator />
  <ToolbarButton label="Add link" shortcut="⌘K"><Link2 /></ToolbarButton>
</Toolbar>`;

const textCode = `<Toolbar aria-label="Document">
  <ToolbarButton leadingIcon={Pencil}>Edit</ToolbarButton>
  <ToolbarButton shortcut="⌘S">Save</ToolbarButton>
  <ToolbarSeparator />
  <DropdownMenu>
    <DropdownTrigger render={<ToolbarButton trailingIcon={ChevronDown}>Insert</ToolbarButton>} />
    <DropdownContent className="w-40">
      <MenuItem index={0} label="Image" />
      <MenuItem index={1} label="Table" />
      <MenuItem index={2} label="Divider" />
    </DropdownContent>
  </DropdownMenu>
</Toolbar>`;

const verticalCode = `const [tool, setTool] = useState("select");

<Toolbar aria-label="Tools" orientation="vertical">
  <ToolbarGroup type="single" value={tool} onValueChange={setTool} aria-label="Tool">
    <ToolbarToggle value="select" label="Select" shortcut="V"><MousePointer2 /></ToolbarToggle>
    <ToolbarToggle value="draw" label="Draw" shortcut="P"><Pencil /></ToolbarToggle>
    <ToolbarToggle value="shape" label="Shape" shortcut="R"><Square /></ToolbarToggle>
    <ToolbarToggle value="text" label="Text" shortcut="T"><Type /></ToolbarToggle>
  </ToolbarGroup>
  <ToolbarSeparator />
  <ToolbarButton label="Clear canvas"><Eraser /></ToolbarButton>
</Toolbar>`;

const ghostCode = `<Toolbar aria-label="Formatting" variant="ghost">
  <ToolbarToggle label="Bold" shortcut="⌘B"><Bold /></ToolbarToggle>
  <ToolbarToggle label="Italic" shortcut="⌘I"><Italic /></ToolbarToggle>
  <ToolbarToggle label="Underline" shortcut="⌘U"><Underline /></ToolbarToggle>
  <ToolbarSeparator />
  <ToolbarButton label="Add link"><Link2 /></ToolbarButton>
</Toolbar>`;

const disabledCode = `<Toolbar aria-label="History">
  <ToolbarButton label="Undo"><Undo2 /></ToolbarButton>
  <ToolbarButton label="Redo" disabled><Redo2 /></ToolbarButton>
  <ToolbarSeparator />
  <ToolbarButton>Publish</ToolbarButton>
</Toolbar>`;

function FormattingToolbar() {
  return (
    <Toolbar aria-label="Formatting">
      <ToolbarButton label="Undo" shortcut="⌘Z"><Undo2 /></ToolbarButton>
      <ToolbarButton label="Redo" shortcut="⇧⌘Z"><Redo2 /></ToolbarButton>
      <ToolbarSeparator />
      <ToolbarGroup type="multiple" aria-label="Style">
        <ToolbarToggle value="bold" label="Bold" shortcut="⌘B"><Bold /></ToolbarToggle>
        <ToolbarToggle value="italic" label="Italic" shortcut="⌘I"><Italic /></ToolbarToggle>
        <ToolbarToggle value="underline" label="Underline" shortcut="⌘U"><Underline /></ToolbarToggle>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup type="single" defaultValue="left" aria-label="Alignment">
        <ToolbarToggle value="left" label="Align left"><AlignLeft /></ToolbarToggle>
        <ToolbarToggle value="center" label="Align center"><AlignCenter /></ToolbarToggle>
        <ToolbarToggle value="right" label="Align right"><AlignRight /></ToolbarToggle>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarButton label="Add link" shortcut="⌘K"><Link2 /></ToolbarButton>
    </Toolbar>
  );
}

function ToolsToolbar() {
  const [tool, setTool] = useState("select");
  return (
    <Toolbar aria-label="Tools" orientation="vertical">
      <ToolbarGroup type="single" value={tool} onValueChange={setTool} aria-label="Tool">
        <ToolbarToggle value="select" label="Select" shortcut="V"><MousePointer2 /></ToolbarToggle>
        <ToolbarToggle value="draw" label="Draw" shortcut="P"><Pencil /></ToolbarToggle>
        <ToolbarToggle value="shape" label="Shape" shortcut="R"><Square /></ToolbarToggle>
        <ToolbarToggle value="text" label="Text" shortcut="T"><Type /></ToolbarToggle>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarButton label="Clear canvas"><Eraser /></ToolbarButton>
    </Toolbar>
  );
}

export default function ToolbarDoc() {
  return (
    <DocPage
      title="Toolbar"
      slug="toolbar"
      description="A row of controls with one tab stop: arrows move between them, and one fill glides under the pointer."
    >
      <DocSection title="Basic">
        <p className="text-site-body text-muted-foreground">
          Pressed toggles next to each other share one fill: press Bold and Italic, then Underline.
        </p>
        <ComponentPreview code={basicCode}>
          <FormattingToolbar />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Text buttons and menus">
        <ComponentPreview code={textCode}>
          <Toolbar aria-label="Document">
            <ToolbarButton leadingIcon={Pencil}>Edit</ToolbarButton>
            <ToolbarButton shortcut="⌘S">Save</ToolbarButton>
            <ToolbarSeparator />
            <DropdownMenu>
              <DropdownTrigger render={<ToolbarButton trailingIcon={ChevronDown}>Insert</ToolbarButton>} />
              <DropdownContent className="w-40">
                <MenuItem index={0} label="Image" />
                <MenuItem index={1} label="Table" />
                <MenuItem index={2} label="Divider" />
              </DropdownContent>
            </DropdownMenu>
          </Toolbar>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Vertical">
        <ComponentPreview code={verticalCode}>
          <ToolsToolbar />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Ghost">
        <ComponentPreview code={ghostCode}>
          <Toolbar aria-label="Formatting" variant="ghost">
            <ToolbarToggle label="Bold" shortcut="⌘B"><Bold /></ToolbarToggle>
            <ToolbarToggle label="Italic" shortcut="⌘I"><Italic /></ToolbarToggle>
            <ToolbarToggle label="Underline" shortcut="⌘U"><Underline /></ToolbarToggle>
            <ToolbarSeparator />
            <ToolbarButton label="Add link"><Link2 /></ToolbarButton>
          </Toolbar>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Disabled items">
        <ComponentPreview code={disabledCode}>
          <Toolbar aria-label="History">
            <ToolbarButton label="Undo"><Undo2 /></ToolbarButton>
            <ToolbarButton label="Redo" disabled><Redo2 /></ToolbarButton>
            <ToolbarSeparator />
            <ToolbarButton>Publish</ToolbarButton>
          </Toolbar>
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable groups={apiReference} />
      </DocSection>
    </DocPage>
  );
}
