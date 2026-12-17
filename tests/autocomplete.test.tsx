// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import * as Base from "@/registry/base/autocomplete";
import * as Radix from "@/registry/radix/autocomplete";
import {
  completionRest,
  filterAutocompleteItems,
} from "@/registry/default/autocomplete-core";

afterEach(cleanup);

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
window.matchMedia ??= ((query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList) as typeof window.matchMedia;

const COMPONENTS = ["Accordion", "Badge", "Button", "Calendar", "Combobox", "Dropdown", "Tabs", "Tooltip"];

describe("autocomplete filtering", () => {
  it("lists labels that start with the query first", () => {
    const { visible } = filterAutocompleteItems(["Tabs", "Table", "Data table", "Stable"], "tab", undefined, undefined);
    expect(visible).toEqual(["Tabs", "Table", "Data table", "Stable"]);
    const ranked = filterAutocompleteItems(["Data table", "Stable", "Table"], "tab", undefined, undefined);
    expect(ranked.visible).toEqual(["Table", "Data table", "Stable"]);
  });

  it("cuts the list to the limit and counts the rest", () => {
    const { visible, hiddenCount } = filterAutocompleteItems(COMPONENTS, "", undefined, 3);
    expect(visible).toHaveLength(3);
    expect(hiddenCount).toBe(5);
  });

  it("keeps items as given with filter={null}", () => {
    const { visible } = filterAutocompleteItems(["Zeta", "Alpha"], "q", null, undefined);
    expect(visible).toEqual(["Zeta", "Alpha"]);
  });

  it("completes only a label that continues the typed text", () => {
    expect(completionRest("Button", "but")).toBe("ton");
    expect(completionRest("Data table", "tab")).toBeNull();
    expect(completionRest("Tabs", "tabs")).toBeNull();
  });
});

describe.each([
  ["base", Base],
  ["radix", Radix],
] as const)("%s Autocomplete", (_name, C) => {
  function setup(props: { inlineComplete?: boolean; limit?: number } = {}) {
    const values: string[] = [];
    function Harness() {
      const [value, setValue] = useState("");
      return (
        <C.Autocomplete
          items={COMPONENTS}
          value={value}
          onValueChange={(next: string) => {
            values.push(next);
            setValue(next);
          }}
          {...props}
        >
          <C.AutocompleteInput placeholder="Find a component" />
          <C.AutocompleteContent>
            <C.AutocompleteList />
            <C.AutocompleteEmpty>No components match.</C.AutocompleteEmpty>
            <C.AutocompleteStatus />
          </C.AutocompleteContent>
        </C.Autocomplete>
      );
    }
    const utils = render(<Harness />);
    const input = utils.getByRole("combobox") as HTMLInputElement;
    const type = async (text: string) => {
      await act(async () => {
        input.focus();
        // A real input event with an inputType, the way typing arrives:
        // Base UI opens its list only for those.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
        input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
      });
    };
    const key = async (k: string) => {
      await act(async () => {
        fireEvent.keyDown(input, { key: k });
      });
    };
    return { ...utils, input, values, type, key };
  }

  it("filters the rows as you type", async () => {
    const { type, findAllByRole } = setup();
    await type("to");
    const options = await findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Tooltip", "Button"]);
  });

  it("draws the rest of the top match after the caret, with a Tab cap", async () => {
    const { type, container } = setup();
    await type("cal");
    const ghost = document.querySelector('[data-slot="autocomplete-ghost"]');
    expect(container.contains(ghost)).toBe(true);
    expect(ghost?.textContent).toBe("calendarTab");
  });

  it("Tab fills the field with the completion", async () => {
    const { type, key, input } = setup();
    await type("dro");
    await key("Tab");
    expect(input.value).toBe("Dropdown");
    expect(document.querySelector('[data-slot="autocomplete-ghost"]')).toBeNull();
  });

  it("draws no completion with inlineComplete off", async () => {
    const { type } = setup({ inlineComplete: false });
    await type("cal");
    expect(document.querySelector('[data-slot="autocomplete-ghost"]')).toBeNull();
  });

  it("ArrowDown then Enter fills the highlighted suggestion", async () => {
    const { type, key, input, findAllByRole } = setup();
    await type("b");
    await findAllByRole("option");
    await key("ArrowDown");
    await key("Enter");
    expect(input.value).toBe("Badge");
  });

  it("Enter with nothing highlighted keeps the typed text", async () => {
    const { type, key, input, findAllByRole } = setup();
    await type("bu");
    await findAllByRole("option");
    await key("Enter");
    expect(input.value).toBe("bu");
  });

  it("leaves Tab to an IME conversion in progress", async () => {
    const { type, input } = setup();
    await type("dro");
    await act(async () => {
      fireEvent.keyDown(input, { key: "Tab", isComposing: true });
    });
    expect(input.value).toBe("dro");
  });

  it("Escape closes the list", async () => {
    const { type, key, input, findAllByRole } = setup();
    await type("t");
    await findAllByRole("option");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    await key("Escape");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("says how many matches the limit left out", async () => {
    const { key, input, findByText } = setup({ limit: 3 });
    await act(async () => input.focus());
    await key("ArrowDown");
    expect(await findByText("5 more")).toBeTruthy();
  });

  it("shows the empty line when nothing matches", async () => {
    const { type, findByText } = setup();
    await type("zzz");
    expect(await findByText("No components match.")).toBeTruthy();
  });
});

describe("radix Autocomplete keyboard", () => {
  function setup() {
    function Harness() {
      const [value, setValue] = useState("");
      return (
        <Radix.Autocomplete items={COMPONENTS} value={value} onValueChange={setValue}>
          <Radix.AutocompleteInput placeholder="Find a component" />
          <Radix.AutocompleteContent>
            <Radix.AutocompleteList>
              {(item) => {
                const v = typeof item === "string" ? item : item.value;
                return <Radix.AutocompleteItem key={v} value={v} disabled={v === "Badge"} />;
              }}
            </Radix.AutocompleteList>
          </Radix.AutocompleteContent>
        </Radix.Autocomplete>
      );
    }
    const utils = render(<Harness />);
    const input = utils.getByRole("combobox") as HTMLInputElement;
    const type = async (text: string) => {
      await act(async () => {
        input.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
        input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
      });
    };
    const key = async (k: string, init: Record<string, unknown> = {}) => {
      await act(async () => {
        fireEvent.keyDown(input, { key: k, ...init });
      });
    };
    return { ...utils, input, type, key };
  }

  it("skips a disabled row with the arrows", async () => {
    const { type, key, input, findAllByRole } = setup();
    await type("b");
    const rows = await findAllByRole("option");
    expect(rows.slice(0, 2).map((r) => r.textContent)).toEqual(["Badge", "Button"]);
    await key("ArrowDown");
    await key("Enter");
    expect(input.value).toBe("Button");
  });

  it("leaves Enter and the arrows to an IME conversion in progress", async () => {
    const { type, key, input, findAllByRole } = setup();
    await type("bu");
    await findAllByRole("option");
    await key("ArrowDown", { isComposing: true });
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    await key("ArrowDown");
    await key("Enter", { isComposing: true });
    expect(input.value).toBe("bu");
  });
});
