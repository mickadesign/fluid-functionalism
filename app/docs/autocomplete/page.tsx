"use client";

import { useEffect, useRef, useState } from "react";
import { useIcons } from "@/lib/icon-context";
import {
  Autocomplete,
  AutocompleteInput,
  AutocompleteContent,
  AutocompleteList,
  AutocompleteItem,
  AutocompleteEmpty,
  AutocompleteStatus,
  AutocompleteMatch,
  type AutocompleteItemData,
} from "@/components/flavored/autocomplete";
import { ComponentPreview } from "@/lib/docs/ComponentPreview";
import { PropsTable } from "@/lib/docs/PropsTable";
import { DocPage, DocSection } from "@/lib/docs/DocPage";
import { COMBOBOX_COMPONENTS } from "@/lib/preset/combobox-options";
import { apiReference } from "@/lib/docs/api/autocomplete";

// The library's own components, as suggestions.
const COMPONENTS = COMBOBOX_COMPONENTS.map((c) => c.label);

// ---------------------------------------------------------------------------
// Code snippets (display only)
// ---------------------------------------------------------------------------

const basicCode = `import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteList,
} from "./components";

const components = ["Accordion", "Badge", "Button", "Card", "Combobox", /* … */];

<Autocomplete items={components} defaultValue="Ta">
  <AutocompleteInput placeholder="Find a component…" aria-label="Component" />
  <AutocompleteContent>
    <AutocompleteList />
    <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
  </AutocompleteContent>
</Autocomplete>`;

const inlineCode = `// On by default: the rest of the best match after the caret, Tab takes it.
<Autocomplete items={components}>…</Autocomplete>

// Off: the list only.
<Autocomplete items={components} inlineComplete={false}>…</Autocomplete>`;

const asyncCode = `const [query, setQuery] = useState("dia");
const [results, setResults] = useState<string[]>([]);
const [loading, setLoading] = useState(false);

// Keep the last results while the next search is out.
useEffect(() => {
  if (!query.trim()) return setResults([]);
  setLoading(true);
  const id = setTimeout(async () => {
    setResults(await searchComponents(query));
    setLoading(false);
  }, 300);
  return () => clearTimeout(id);
}, [query]);

<Autocomplete
  items={results}
  value={query}
  onValueChange={setQuery}
  filter={null}
  loading={loading}
>
  <AutocompleteInput icon={SearchIcon} placeholder="Search the docs…" />
  <AutocompleteContent>
    <AutocompleteList />
    <AutocompleteEmpty>No results.</AutocompleteEmpty>
  </AutocompleteContent>
</Autocomplete>`;

const limitCode = `<Autocomplete items={components} defaultValue="e" limit={5}>
  <AutocompleteInput placeholder="Find a component…" />
  <AutocompleteContent>
    <AutocompleteList />
    <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
    <AutocompleteStatus />
  </AutocompleteContent>
</Autocomplete>`;

const customCode = `const pages = [
  { value: "button", label: "Button", group: "Actions" },
  { value: "dialog", label: "Dialog", group: "Overlays" },
  /* … */
];

<Autocomplete items={pages} value={query} onValueChange={setQuery}>
  <AutocompleteInput placeholder="Jump to a page…" clearable />
  <AutocompleteContent>
    <AutocompleteList>
      {(item, index) => (
        <AutocompleteItem key={item.value} value={item.value} icon={FileIcon}>
          <span className="flex items-center">
            <AutocompleteMatch text={item.label} query={query} />
            <span className="ml-auto pl-3 text-muted-foreground">{item.group}</span>
          </span>
        </AutocompleteItem>
      )}
    </AutocompleteList>
  </AutocompleteContent>
</Autocomplete>`;

const disabledCode = `<Autocomplete items={components} defaultValue="Button" disabled>
  <AutocompleteInput placeholder="Find a component…" />
  …
</Autocomplete>`;

// ---------------------------------------------------------------------------
// Demo data
// ---------------------------------------------------------------------------

const PAGES = [
  { value: "button", label: "Button", group: "Actions" },
  { value: "dropdown", label: "Dropdown", group: "Menus" },
  { value: "context-menu", label: "Context menu", group: "Menus" },
  { value: "command-menu", label: "Command menu", group: "Menus" },
  { value: "dialog", label: "Dialog", group: "Overlays" },
  { value: "tooltip", label: "Tooltip", group: "Overlays" },
  { value: "input", label: "Input", group: "Fields" },
  { value: "combobox", label: "Combobox", group: "Fields" },
  { value: "select", label: "Select", group: "Fields" },
  { value: "table", label: "Table", group: "Data" },
  { value: "data-table", label: "Data table", group: "Data" },
];

const PAGE_GROUPS = new Map(PAGES.map((p) => [p.value, p.group]));

const searchComponents = (q: string) => COMPONENTS.filter((c) => c.toLocaleLowerCase().includes(q));
const ASYNC_START = "dia";

// A pretend search: the component names, half a second later. The last
// answer stays on show while the next one is out.
function useSimulatedSearch(query: string) {
  const q = query.trim().toLocaleLowerCase();
  const [resolved, setResolved] = useState<{ query: string; results: string[] }>(() => ({
    query: ASYNC_START,
    results: searchComponents(ASYNC_START),
  }));
  useEffect(() => {
    if (!q) return;
    const id = setTimeout(
      () => setResolved({ query: q, results: searchComponents(q) }),
      500
    );
    return () => clearTimeout(id);
  }, [q]);
  return {
    results: q ? resolved.results : [],
    loading: q !== "" && resolved.query !== q,
  };
}

// Each example rests open, showing its list and completion, and becomes a
// plain field the moment the pointer or focus enters its preview.
function useAtRest() {
  const markerRef = useRef<HTMLSpanElement>(null);
  const [engaged, setEngaged] = useState(false);
  const [live, setLive] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const frame = markerRef.current?.closest("[data-component-preview]");
    if (!frame) return;
    let hovered = false;
    let focused = false;
    const sync = () => {
      const next = hovered || focused;
      setEngaged(next);
      if (!next) setLive({});
    };
    const enter = () => ((hovered = true), sync());
    const leave = () => ((hovered = false), sync());
    const focusIn = () => ((focused = true), sync());
    const focusOut = (e: Event) => {
      if (frame.contains((e as FocusEvent).relatedTarget as Node | null)) return;
      focused = false;
      sync();
    };
    // A press outside (on the hover shield, or anywhere off the preview)
    // ends the session: the field lets go of focus and rests again, even
    // when another example's open list claims the press first.
    const pressOutside = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!focused || !target) return;
      if (frame.contains(target) || target.closest("[role=listbox]")) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && frame.contains(active)) requestAnimationFrame(() => active.blur());
    };
    document.addEventListener("pointerdown", pressOutside, true);
    frame.addEventListener("pointerenter", enter);
    frame.addEventListener("pointerleave", leave);
    frame.addEventListener("focusin", focusIn);
    frame.addEventListener("focusout", focusOut);
    return () => {
      document.removeEventListener("pointerdown", pressOutside, true);
      frame.removeEventListener("pointerenter", enter);
      frame.removeEventListener("pointerleave", leave);
      frame.removeEventListener("focusin", focusIn);
      frame.removeEventListener("focusout", focusOut);
    };
  }, []);
  return {
    marker: <span ref={markerRef} hidden />,
    // At rest the list stays under its field wherever the page scrolls.
    contentProps: { avoidCollisions: engaged },
    bind: (key = "field") => ({
      open: engaged ? Boolean(live[key]) : true,
      onOpenChange: (next: boolean) => setLive((m) => (m[key] === next ? m : { ...m, [key]: next })),
    }),
  };
}

export default function AutocompleteDoc() {
  const icons = useIcons();
  const [query, setQuery] = useState(ASYNC_START);
  const [page, setPage] = useState("menu");
  const { results, loading } = useSimulatedSearch(query);
  const basic = useAtRest();
  const inline = useAtRest();
  const asyncRest = useAtRest();
  const limit = useAtRest();
  const custom = useAtRest();

  return (
    <DocPage
      title="Autocomplete"
      slug="autocomplete"
      description="A text field that suggests as you type, and finishes the word inline when you press Tab."
    >
      <DocSection title="Basic">
        <p className="text-site-body text-muted-foreground">
          The value is what you type; a suggestion only fills the field. Arrow down into the list and press Enter, or click a row.
        </p>
        <ComponentPreview code={basicCode} minHeightClass="min-h-[320px]" align="top">
          <div className="w-full max-w-xs">
            {basic.marker}
            <Autocomplete items={COMPONENTS} defaultValue="Ta" {...basic.bind()}>
              <AutocompleteInput placeholder="Find a component…" aria-label="Component" />
              <AutocompleteContent {...basic.contentProps}>
                <AutocompleteList />
                <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
              </AutocompleteContent>
            </Autocomplete>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Inline completion">
        <p className="text-site-body text-muted-foreground">
          The rest of the best match shows after the caret with a Tab cap. Tab, or → at the end of the text, takes it; arrowing onto a row previews that row instead.
        </p>
        <ComponentPreview code={inlineCode} minHeightClass="min-h-[320px]" align="top">
          <div className="flex w-full max-w-xl flex-col gap-3 sm:flex-row">
            {inline.marker}
            <div className="flex-1">
              <Autocomplete items={COMPONENTS} defaultValue="Dro" {...inline.bind("with")}>
                <AutocompleteInput placeholder="With completion" aria-label="With completion" />
                <AutocompleteContent {...inline.contentProps}>
                  <AutocompleteList />
                  <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
                </AutocompleteContent>
              </Autocomplete>
            </div>
            <div className="flex-1">
              <Autocomplete items={COMPONENTS} defaultValue="Car" inlineComplete={false} {...inline.bind("without")}>
                <AutocompleteInput placeholder="List only" aria-label="List only" />
                <AutocompleteContent {...inline.contentProps}>
                  <AutocompleteList />
                  <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
                </AutocompleteContent>
              </Autocomplete>
            </div>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Async search">
        <p className="text-site-body text-muted-foreground">
          Filter on your side, pass the results with <code>filter={"{null}"}</code>, and set <code>loading</code> while they arrive. The search icon turns into a spinner, the last results stay put until the new ones land, and the list waits closed until there is something to show.
        </p>
        <ComponentPreview code={asyncCode} minHeightClass="min-h-[320px]" align="top">
          <div className="w-full max-w-xs">
            {asyncRest.marker}
            <Autocomplete
              items={results}
              value={query}
              onValueChange={setQuery}
              filter={null}
              loading={loading}
              {...asyncRest.bind()}
            >
              <AutocompleteInput icon={icons.search} placeholder="Search the docs…" aria-label="Search the docs" />
              <AutocompleteContent {...asyncRest.contentProps}>
                <AutocompleteList />
                <AutocompleteEmpty>No results.</AutocompleteEmpty>
              </AutocompleteContent>
            </Autocomplete>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Limit">
        <p className="text-site-body text-muted-foreground">
          <code>limit</code> keeps the list short; <code>AutocompleteStatus</code> counts what it left out.
        </p>
        <ComponentPreview code={limitCode} minHeightClass="min-h-[320px]" align="top">
          <div className="w-full max-w-xs">
            {limit.marker}
            <Autocomplete items={COMPONENTS} defaultValue="e" limit={5} {...limit.bind()}>
              <AutocompleteInput placeholder="Find a component…" aria-label="Component" />
              <AutocompleteContent {...limit.contentProps}>
                <AutocompleteList />
                <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
                <AutocompleteStatus />
              </AutocompleteContent>
            </Autocomplete>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Custom rows">
        <p className="text-site-body text-muted-foreground">
          Render your own row and keep the match drawn heavier with <code>AutocompleteMatch</code>.
        </p>
        <ComponentPreview code={customCode} minHeightClass="min-h-[320px]" align="top">
          <div className="w-full max-w-xs">
            {custom.marker}
            <Autocomplete items={PAGES} value={page} onValueChange={setPage} {...custom.bind()}>
              <AutocompleteInput placeholder="Jump to a page…" aria-label="Page" clearable />
              <AutocompleteContent {...custom.contentProps}>
                <AutocompleteList>
                  {(item: AutocompleteItemData) =>
                    typeof item === "string" ? null : (
                      <AutocompleteItem key={item.value} value={item.value} icon={icons.file}>
                        <span className="flex items-center">
                          <AutocompleteMatch text={item.label} query={page} />
                          <span className="ml-auto pl-3 text-muted-foreground">{PAGE_GROUPS.get(item.value)}</span>
                        </span>
                      </AutocompleteItem>
                    )
                  }
                </AutocompleteList>
                <AutocompleteEmpty>No page matches.</AutocompleteEmpty>
              </AutocompleteContent>
            </Autocomplete>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection title="Disabled">
        <ComponentPreview code={disabledCode}>
          <div className="w-full max-w-xs">
            <Autocomplete items={COMPONENTS} defaultValue="Button" disabled>
              <AutocompleteInput placeholder="Find a component…" aria-label="Component" />
              <AutocompleteContent>
                <AutocompleteList />
              </AutocompleteContent>
            </Autocomplete>
          </div>
        </ComponentPreview>
      </DocSection>

      <DocSection>
        <PropsTable groups={apiReference} title="API Reference" />
      </DocSection>
    </DocPage>
  );
}
