"use client";

import { useRef, useState } from "react";
import { Kbd, KbdGroup, useKeyboardShortcut } from "@/registry/default/kbd";
import { Input } from "@/registry/default/input";
import { Button } from "@/components/ui/button";
import { ComponentPreview } from "@/lib/docs/ComponentPreview";
import { PropsTable } from "@/lib/docs/PropsTable";
import { DocPage, DocSection } from "@/lib/docs/DocPage";
import { apiReference } from "@/lib/docs/api/kbd";

const keyCode = `import { Kbd } from "./components";

<Kbd>Esc</Kbd>
<Kbd>↵</Kbd>
<Kbd>Tab</Kbd>`;

const comboCode = `import { KbdGroup } from "./components";

<KbdGroup keys="mod+k" />          // ⌘K on a Mac, Ctrl K elsewhere
<KbdGroup keys="mod+shift+p" />
<KbdGroup keys="alt+↑" />
<KbdGroup keys={["Page Up"]} />`;

const proseCode = `<p>
  Press <KbdGroup keys="mod+k" /> to search every page, or <Kbd>/</Kbd> from anywhere outside a field.
</p>`;

const invertedCode = `<Button variant="primary">
  Send <KbdGroup keys="mod+enter" tone="inverted" />
</Button>`;

const listenCode = `import { useRef, useState } from "react";
import { Button, Input, KbdGroup, useKeyboardShortcut } from "./components";

export function Draft() {
  const [saved, setSaved] = useState(0);
  // A combo with a modifier fires inside the field too.
  useKeyboardShortcut("mod+s", () => setSaved((n) => n + 1));

  return (
    <div className="flex gap-2">
      <Input defaultValue="Release notes, December" aria-label="Title" />
      <Button variant="secondary" onClick={() => setSaved((n) => n + 1)}>
        Save <KbdGroup keys="mod+s" />
      </Button>
    </div>
  );
}`;

function ListenDemo() {
  const scope = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(0);
  // The docs preview keeps its keys, so the demo listens inside itself.
  useKeyboardShortcut("mod+s", () => setSaved((n) => n + 1), { scope });

  return (
    <div ref={scope} className="flex w-full max-w-sm flex-col gap-2">
      <div className="flex gap-2">
        <Input defaultValue="Release notes, December" aria-label="Title" />
        <Button variant="secondary" onClick={() => setSaved((n) => n + 1)}>
          Save <KbdGroup keys="mod+s" />
        </Button>
      </div>
      <p className="text-[13px] text-muted-foreground" aria-live="polite">
        {saved === 0 ? "Not saved yet" : `Saved ${saved} ${saved === 1 ? "time" : "times"}`}
      </p>
    </div>
  );
}

export default function KbdDoc() {
  return (
    <DocPage
      title="Kbd"
      slug="kbd"
      description="Keys and shortcuts in one filled cap, drawn for the reader’s platform."
    >
      <DocSection title="Key">
        <ComponentPreview code={keyCode}>
          <div className="flex items-center gap-3">
            <Kbd>Esc</Kbd>
            <Kbd>↵</Kbd>
            <Kbd>Tab</Kbd>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Combo">
        <p className="text-site-body text-muted-foreground">
          One string per shortcut. mod is ⌘ on a Mac and Ctrl elsewhere, so the same code draws the right keys for each reader.
        </p>
        <ComponentPreview code={comboCode}>
          <div className="flex flex-wrap items-center gap-4">
            <KbdGroup keys="mod+k" />
            <KbdGroup keys="mod+shift+p" />
            <KbdGroup keys="alt+↑" />
            <KbdGroup keys={["Page Up"]} />
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="In text">
        <ComponentPreview code={proseCode}>
          <p className="max-w-sm text-[14px] leading-6 text-foreground">
            Press <KbdGroup keys="mod+k" /> to search every page, or <Kbd>/</Kbd> from anywhere outside a field.
          </p>
        </ComponentPreview>
      </DocSection>

      <DocSection title="On a dark surface">
        <ComponentPreview code={invertedCode}>
          <Button variant="primary">
            Send <KbdGroup keys="mod+enter" tone="inverted" />
          </Button>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Listen for it">
        <p className="text-site-body text-muted-foreground">
          useKeyboardShortcut reads the same string, so the cap you show and the key you handle never disagree.
        </p>
        <ComponentPreview code={listenCode}>
          <ListenDemo />
        </ComponentPreview>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable groups={apiReference} />
      </DocSection>
    </DocPage>
  );
}
