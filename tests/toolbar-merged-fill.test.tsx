// @vitest-environment jsdom
/**
 * Toolbar: pressed toggles next to each other share one fill. The toolbar
 * paints the fills itself (one block per run of pressed neighbours) and a
 * separator always ends a run. A pressed toggle the toolbar paints draws no
 * fill of its own, so the two never stack.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { Toolbar, ToolbarGroup, ToolbarSeparator, ToolbarToggle } from "@/registry/default/toolbar";
import { useMergeSplitBlocks, type Run } from "@/registry/default/hooks/use-merge-split";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

beforeEach(() => {
  // jsdom lays nothing out: every item is 36px square, placed by its data-x.
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(36);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(36);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    return Number(this.getAttribute("data-x") ?? 0);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const fills = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-slot="selection-fill"]')).map((el) => ({
    left: parseFloat(el.style.left),
    width: parseFloat(el.style.width),
  }));

function Formatting() {
  return (
    <Toolbar aria-label="Formatting">
      <ToolbarGroup type="multiple" aria-label="Style">
        {/* 36px items, the 2px seam apart. */}
        <ToolbarToggle value="bold" label="Bold" data-x={0}>B</ToolbarToggle>
        <ToolbarToggle value="italic" label="Italic" data-x={38}>I</ToolbarToggle>
        <ToolbarToggle value="underline" label="Underline" data-x={76}>U</ToolbarToggle>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarToggle label="Link" data-x={125}>L</ToolbarToggle>
    </Toolbar>
  );
}

// The toolbar measures its items on the frame after they register.
const mount = async () => {
  render(<Formatting />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
};

const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

describe("Toolbar pressed fills", () => {
  it("draws one fill across two pressed neighbours", async () => {
    await mount();
    await press("Bold");
    expect(fills()).toEqual([{ left: 0, width: 36 }]);
    await press("Italic");
    // The one fill springs out to cover both: still one block, and once the
    // spring has settled it runs from Bold's left to Italic's right.
    expect(fills()).toHaveLength(1);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
    });
    expect(fills()).toEqual([{ left: 0, width: 74 }]);
  });

  it("keeps two fills for pressed toggles with one between them", async () => {
    await mount();
    await press("Bold");
    await press("Underline");
    expect(fills()).toEqual([
      { left: 0, width: 36 },
      { left: 76, width: 36 },
    ]);
  });

  it("never runs a fill across a separator", async () => {
    await mount();
    await press("Underline");
    await press("Link");
    expect(fills()).toEqual([
      { left: 76, width: 36 },
      { left: 125, width: 36 },
    ]);
  });

  it("leaves a painted toggle without a fill of its own", async () => {
    await mount();
    await press("Bold");
    const button = screen.getByRole("button", { name: "Bold" });
    // The button clears its fill span in every state...
    expect(button.className).toContain("[&>span:first-child]:bg-transparent!");
    // ...and the span is not given Button's forced-active fill either.
    expect((button.firstElementChild as HTMLElement).className).not.toMatch(/(^|\s)bg-active/);
  });
});

describe("useMergeSplitBlocks along x", () => {
  const rects = [0, 38, 76].map((left) => ({ top: 4, left, width: 36, height: 36 }));

  it("spans a run from its first item's left to its last item's right", () => {
    const runs: Run[] = [{ start: 0, end: 1, id: 1 }];
    const { result } = renderHook(() => useMergeSplitBlocks(runs, rects, 8, "x"));
    expect(result.current).toHaveLength(1);
    expect(result.current[0]).toMatchObject({ top: 4, left: 0, width: 74, height: 36, radii: [8, 8, 8, 8] });
  });

  it("meets at the middle of the bridging item, inner corners sharp", () => {
    let runs: Run[] = [
      { start: 0, end: 0, id: 1 },
      { start: 2, end: 2, id: 2 },
    ];
    const { result, rerender } = renderHook(() => useMergeSplitBlocks(runs, rects, 8, "x"));
    runs = [{ start: 0, end: 2, id: 1 }];
    rerender();
    const [first, second] = result.current;
    // Two halves that meet at x = 56, the middle of the item between them.
    expect(first).toMatchObject({ left: 0, width: 56, radii: [8, 0, 0, 8] });
    expect(second).toMatchObject({ left: 56, width: 56, radii: [0, 8, 8, 0], top: 4, height: 36 });
  });
});
