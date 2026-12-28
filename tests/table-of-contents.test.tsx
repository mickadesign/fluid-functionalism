// @vitest-environment jsdom
/**
 * TableOfContents: the links a screen reader finds whether the rail is open
 * or not, which section is marked, how the rail opens and closes, what a
 * click does, and the headings `useHeadings` reads off a page.
 */
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import {
  TableOfContents,
  useHeadings,
  type TableOfContentsProps,
} from "@/registry/default/table-of-contents";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

const ITEMS = [
  { id: "install", label: "Install" },
  { id: "requirements", label: "Requirements", level: 2 },
  { id: "usage", label: "Usage" },
] as const;

beforeEach(() => {
  HTMLElement.prototype.scrollTo = vi.fn() as unknown as typeof HTMLElement.prototype.scrollTo;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

function Page(props: Partial<TableOfContentsProps>) {
  return (
    <>
      {ITEMS.map((item) => (
        <h2 key={item.id} id={item.id}>
          {item.label}
        </h2>
      ))}
      <TableOfContents items={ITEMS} {...props} />
    </>
  );
}

const nav = (container: HTMLElement) =>
  container.querySelector<HTMLElement>("[data-slot=table-of-contents]")!;
const links = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLAnchorElement>("[data-slot=table-of-contents-link]"));

describe("links", () => {
  it("renders one link per item inside a named nav, closed", () => {
    const { container } = render(<Page />);
    expect(nav(container).tagName).toBe("NAV");
    expect(nav(container).getAttribute("aria-label")).toBe("Table of contents");
    expect(nav(container).hasAttribute("data-open")).toBe(false);
    expect(links(container).map((link) => link.getAttribute("href"))).toEqual([
      "#install",
      "#requirements",
      "#usage",
    ]);
    expect(links(container).map((link) => link.textContent)).toEqual([
      "InstallInstall",
      "RequirementsRequirements",
      "UsageUsage",
    ]);
  });

  it("draws a shorter bar for each level down", () => {
    const { container } = render(<Page />);
    const widths = Array.from(
      container.querySelectorAll<HTMLElement>("[data-slot=table-of-contents-bar]")
    ).map((bar) => bar.style.width);
    expect(widths).toEqual(["16px", "12px", "16px"]);
  });

  it("renders nothing without items, and renders on the server", () => {
    const { container } = render(<TableOfContents items={[]} />);
    expect(container.firstChild).toBeNull();
    expect(renderToString(<Page />)).toContain('href="#usage"');
  });

  it("moves the rail to the right and keeps labels left-aligned", () => {
    const { container } = render(<Page side="right" />);
    expect(nav(container).dataset.side).toBe("right");
    const [, requirements] = links(container);
    expect(requirements.className).not.toContain("justify-end");
    const label = requirements.querySelector<HTMLElement>("[data-slot=table-of-contents-label]")!;
    expect(label.style.paddingLeft).toBe("12px");
    expect(label.style.paddingRight).toBe("");
    const bar = requirements.querySelector<HTMLElement>("[data-slot=table-of-contents-bar]")!;
    expect(bar.style.right).toBe("8px");
  });

  it("puts the list on the menus' surface, 2 levels above the page", () => {
    const { container } = render(<Page />);
    const card = container.querySelector<HTMLElement>("[data-slot=table-of-contents-surface] > *")!;
    expect(card.className).toContain("bg-surface-3");
    expect(card.className).toContain("shadow-surface-3");
    expect(nav(container).hasAttribute("data-variant")).toBe(false);
  });

  it("stacks the rail itself over the page, since a sticky one traps a z-index inside it", () => {
    const { container } = render(<Page className="sticky top-1/2" />);
    expect(nav(container).className).toContain("z-[var(--z-sticky,30)]");
    act(() => links(container)[0].focus());
    expect(nav(container).hasAttribute("data-open")).toBe(true);
    expect(nav(container).className).toContain("z-[var(--z-popover,60)]");
    expect(nav(container).className).not.toContain("--z-sticky");
  });
});

describe("the current section", () => {
  it("marks the first item until told otherwise", () => {
    const { container } = render(<Page />);
    expect(container.querySelector("[aria-current]")?.getAttribute("href")).toBe("#install");
  });

  it("follows activeId when controlled, and marks none for null", () => {
    const { container, rerender } = render(<Page activeId="requirements" />);
    expect(container.querySelector("[aria-current]")?.getAttribute("href")).toBe("#requirements");
    rerender(<Page activeId={null} />);
    expect(container.querySelector("[aria-current]")).toBeNull();
  });
});

describe("opening and closing", () => {
  it("a click on the closed rail opens it, Escape closes it", () => {
    const { container } = render(<Page />);
    fireEvent.click(nav(container));
    expect(nav(container).hasAttribute("data-open")).toBe(true);
    fireEvent.keyDown(nav(container), { key: "Escape" });
    expect(nav(container).hasAttribute("data-open")).toBe(false);
  });

  it("a mouse opens it after a rest, not on the way across", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<Page />);
      fireEvent.pointerEnter(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(50));
      expect(nav(container).hasAttribute("data-open")).toBe(false);
      fireEvent.pointerLeave(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(500));
      expect(nav(container).hasAttribute("data-open")).toBe(false);

      fireEvent.pointerEnter(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(100));
      expect(nav(container).hasAttribute("data-open")).toBe(true);
      fireEvent.pointerLeave(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(150));
      expect(nav(container).hasAttribute("data-open")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a press outside closes it", () => {
    const { container } = render(<Page />);
    fireEvent.click(nav(container));
    fireEvent.pointerDown(document.body);
    expect(nav(container).hasAttribute("data-open")).toBe(false);
  });

  it("lights the focused row, as a Dropdown's highlight follows focus", () => {
    // Keyboard focus: jsdom's own answer depends on what earlier tests did.
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector) {
      return selector === ":focus-visible" || matches.call(this, selector);
    });
    const { container } = render(<Page />);
    const [first, second] = links(container);
    act(() => first.focus());
    expect(nav(container).hasAttribute("data-open")).toBe(true);
    expect(first.hasAttribute("data-fluid-hover-active")).toBe(true);
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(second.hasAttribute("data-fluid-hover-active")).toBe(true);
    expect(first.hasAttribute("data-fluid-hover-active")).toBe(false);
  });

  it("arrow keys move focus between links", () => {
    const { container } = render(<Page />);
    const [first, second, third] = links(container);
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: "End" });
    expect(document.activeElement).toBe(third);
    fireEvent.keyDown(third, { key: "Home" });
    expect(document.activeElement).toBe(first);
  });
});

describe("a click on a link", () => {
  it("lands the heading at its scroll-margin-top, or 24px below the top without one", () => {
    const { container } = render(<Page />);
    fireEvent.click(links(container)[1]);
    expect(window.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: -24 }));

    const real = window.getComputedStyle.bind(window);
    const spy = vi
      .spyOn(window, "getComputedStyle")
      .mockImplementation((element, pseudo) =>
        (element as Element).id === "usage"
          ? ({ scrollMarginTop: "64px" } as CSSStyleDeclaration)
          : real(element, pseudo)
      );
    try {
      fireEvent.click(links(container)[2]);
      expect(window.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: -64 }));
    } finally {
      spy.mockRestore();
    }
  });

  it("closes the list, which opens again once the pointer comes back onto the rail", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<Page />);
      fireEvent.pointerEnter(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(100));
      expect(nav(container).hasAttribute("data-open")).toBe(true);

      fireEvent.click(links(container)[2]);
      expect(nav(container).hasAttribute("data-open")).toBe(false);
      // The list folds back onto the rail, under a pointer resting there:
      // no new hover, so nothing opens. (jsdom lays the rail out at 0, 0.)
      fireEvent.pointerLeave(nav(container), { pointerType: "mouse" });
      fireEvent.pointerMove(document, { pointerType: "mouse", clientX: 2, clientY: 2 });
      fireEvent.pointerEnter(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(500));
      expect(nav(container).hasAttribute("data-open")).toBe(false);

      // Just beside the rail, where the list was, and back onto it.
      fireEvent.pointerMove(document, { pointerType: "mouse", clientX: 40, clientY: 4 });
      fireEvent.pointerLeave(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(200));
      fireEvent.pointerEnter(nav(container), { pointerType: "mouse" });
      act(() => void vi.advanceTimersByTime(100));
      expect(nav(container).hasAttribute("data-open")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks its section, scrolls the window and updates the hash", () => {
    const onActiveChange = vi.fn();
    const { container } = render(<Page onActiveChange={onActiveChange} />);
    fireEvent.click(links(container)[2]);
    expect(onActiveChange).toHaveBeenCalledWith("usage");
    expect(container.querySelector("[aria-current]")?.getAttribute("href")).toBe("#usage");
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#usage");
  });

  it("scrolls the element around the headings that scrolls, and leaves the address alone", () => {
    function Framed() {
      return (
        <div data-testid="scroller" style={{ overflowY: "auto" }}>
          <Page />
        </div>
      );
    }
    const { container, getByTestId } = render(<Framed />);
    const scroller = getByTestId("scroller");
    // It holds more than it shows: jsdom lays nothing out.
    Object.defineProperty(scroller, "scrollHeight", { configurable: true, value: 1000 });
    Object.defineProperty(scroller, "clientHeight", { configurable: true, value: 200 });
    fireEvent.click(links(container)[1]);
    expect(scroller.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
  });

  it("scrolls the window past an element that does not scroll", () => {
    const { container } = render(
      <div style={{ overflowY: "auto" }}>
        <Page />
      </div>
    );
    fireEvent.click(links(container)[1]);
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("takes focus along to the heading when the link is followed from the keyboard", () => {
    const { container } = render(<Page />);
    const [, second, third] = links(container);
    // A pointer click (a click count of 1) leaves focus where it was.
    fireEvent.click(second, { detail: 1 });
    expect(document.activeElement).not.toBe(document.getElementById("requirements"));
    // Enter on a link clicks it with a count of 0.
    const heading = document.getElementById("usage")!;
    fireEvent.click(third, { detail: 0 });
    expect(document.activeElement).toBe(heading);
    expect(heading.getAttribute("tabindex")).toBe("-1");
    act(() => heading.blur());
    expect(heading.hasAttribute("tabindex")).toBe(false);
  });

  it("finds an element that starts to scroll once the content grows", () => {
    const watched = new Set<Element>();
    const callbacks: Array<() => void> = [];
    class Recording {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe(target: Element) {
        watched.add(target);
      }
      unobserve(target: Element) {
        watched.delete(target);
      }
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", Recording);
    try {
      const { getByTestId } = render(
        <div data-testid="scroller" style={{ overflowY: "auto" }}>
          <article>
            <Page />
          </article>
        </div>
      );
      const scroller = getByTestId("scroller");
      expect(watched.has(scroller)).toBe(false);
      Object.defineProperty(scroller, "scrollHeight", { configurable: true, value: 1000 });
      Object.defineProperty(scroller, "clientHeight", { configurable: true, value: 200 });
      act(() => callbacks.forEach((callback) => callback()));
      expect(watched.has(scroller)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("leaves a modified click to the browser", () => {
    const { container } = render(<Page />);
    fireEvent.click(links(container)[2], { metaKey: true });
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(container.querySelector("[aria-current]")?.getAttribute("href")).toBe("#install");
  });
});

describe("opening", () => {
  const SECTIONS = Array.from({ length: 8 }, (_, i) => ({ id: `w${i}`, label: `Part ${i}` }));
  const parts = (container: HTMLElement) => ({
    bars: Array.from(container.querySelectorAll<HTMLElement>("[data-slot=table-of-contents-bar]")),
    labels: Array.from(
      container.querySelectorAll<HTMLElement>("[data-slot=table-of-contents-label]")
    ),
    links: Array.from(container.querySelectorAll<HTMLElement>("a")),
    card: container.querySelector<HTMLElement>("[data-slot=table-of-contents-surface]")!,
  });
  const scaleOf = (element: HTMLElement) => {
    const match = /scale\(([\d.]+)\)/.exec(element.style.transform);
    return match ? Number(match[1]) : 1;
  };

  it("closed, draws the list at the rail's scale, with only the bars showing", () => {
    const { container } = render(<TableOfContents items={SECTIONS} />);
    const { bars, labels, links, card } = parts(container);
    expect(bars.every((bar) => bar.style.opacity === "1")).toBe(true);
    expect(labels.every((label) => label.style.opacity === "0")).toBe(true);
    expect(card.style.opacity).toBe("0");
    // Rows 30px apart drawn a third of their size: 10px, a bar apart.
    expect(scaleOf(labels[0])).toBeCloseTo(1 / 3, 2);
    expect(scaleOf(card)).toBeCloseTo(1 / 3, 2);
    // Row 0 sits 13px up, on its bar's line.
    expect(links[0].style.transform).toContain("translateY(-13px)");
  });

  it("open, shows the list at its own size and no bar", async () => {
    const { container } = render(<TableOfContents items={SECTIONS} />);
    const { bars, labels, links, card } = parts(container);
    fireEvent.click(nav(container));
    await waitFor(() => {
      expect(links[0].style.transform).toBe("none");
      expect(labels.every((label) => scaleOf(label) === 1)).toBe(true);
    });
    expect(labels.every((label) => label.style.opacity === "1")).toBe(true);
    expect(bars.every((bar) => bar.style.opacity === "0")).toBe(true);
    expect(card.style.opacity).toBe("1");
  });

  it("scales text and card as one, and never shows a bar through text that reads", async () => {
    const { container } = render(<TableOfContents items={SECTIONS} />);
    const { bars, labels, card } = parts(container);
    let crossed = false;
    let apart = false;
    const scales: number[] = [];
    const observer = new MutationObserver(() => {
      const scale = scaleOf(card);
      if (labels.some((label) => Math.abs(scaleOf(label) - scale) > 0.001)) apart = true;
      scales.push(scale);
      labels.forEach((label, index) => {
        if (Number(label.style.opacity) > 0.6 && Number(bars[index].style.opacity) > 0) {
          crossed = true;
        }
      });
    });
    observer.observe(container, { attributes: true, attributeFilter: ["style"], subtree: true });
    fireEvent.click(nav(container), { clientY: 55 });
    await waitFor(() => expect(scaleOf(card)).toBe(1));
    observer.disconnect();
    expect(crossed).toBe(false);
    expect(apart).toBe(false);
    // It grows through the sizes between, not in one step.
    expect(scales.some((scale) => scale > 0.4 && scale < 0.9)).toBe(true);
  });

  it("closing brings the bars back and clears the labels", async () => {
    const { container } = render(<TableOfContents items={SECTIONS} />);
    const { bars, labels } = parts(container);
    fireEvent.click(nav(container));
    await waitFor(() => expect(labels[0].style.opacity).toBe("1"));
    fireEvent.keyDown(nav(container), { key: "Escape" });
    await waitFor(() => {
      expect(bars.every((bar) => bar.style.opacity === "1")).toBe(true);
      expect(labels.every((label) => label.style.opacity === "0")).toBe(true);
    });
  });
});

describe("the mark", () => {
  const SECTIONS = Array.from({ length: 8 }, (_, i) => ({ id: `m${i}`, label: `Part ${i}` }));
  const bars = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>("[data-slot=table-of-contents-bar]"));
  const tone = (bar: HTMLElement) => parseFloat(bar.style.getPropertyValue("--toc-tone"));

  it("draws the current section's bar darker, at its own length", () => {
    const { container } = render(<TableOfContents items={SECTIONS} activeId="m2" />);
    const [, other, current] = bars(container);
    expect(tone(current)).toBe(100);
    expect(tone(other)).toBe(25);
    for (const bar of [current, other]) expect(bar.style.transform).not.toContain("scale");
  });

  it("marks none while no section is current", () => {
    const { container } = render(<TableOfContents items={SECTIONS} activeId={null} />);
    expect(bars(container).every((bar) => tone(bar) === 25)).toBe(true);
  });

  it("crosses every bar on its way to a section further down", async () => {
    const { container, rerender } = render(<TableOfContents items={SECTIONS} activeId="m0" />);
    const all = bars(container);
    const marked = new Set<number>();
    const observer = new MutationObserver(() => {
      all.forEach((bar, index) => {
        if (tone(bar) === 100) marked.add(index);
      });
    });
    observer.observe(container, { attributes: true, attributeFilter: ["style"], subtree: true });
    rerender(<TableOfContents items={SECTIONS} activeId="m6" />);
    // Head and tail both home: the mark is 1 bar again.
    await waitFor(() => {
      expect(tone(all[6])).toBe(100);
      expect(tone(all[5])).toBe(25);
    });
    observer.disconnect();
    expect([...marked].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(tone(all[0])).toBe(25);
  });
});

describe("more headings than the view has room for", () => {
  const MANY = Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, label: `Section ${i}` }));
  const bars = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>("[data-slot=table-of-contents-bar]"));
  const height = window.innerHeight;

  beforeEach(() => {
    // 200px of rail: the window less 24px a side.
    window.innerHeight = 248;
  });
  afterEach(() => {
    window.innerHeight = height;
  });

  it("leaves a rail that fits alone", () => {
    const { container } = render(<Page />);
    expect(nav(container).style.height).toBe("30px");
    expect(nav(container).hasAttribute("data-cut")).toBe(false);
    expect(bars(container).every((bar) => bar.style.opacity === "1")).toBe(true);
  });

  it("cuts the rail to the view, around the current section, and fades its edges", () => {
    const { container } = render(<TableOfContents items={MANY} activeId="s30" />);
    expect(nav(container).style.height).toBe("200px");
    expect(nav(container).hasAttribute("data-cut")).toBe(true);
    const shown = bars(container).map((bar) => Number(bar.style.opacity));
    // The current bar sits in the middle, with 9 a side: the ones on the
    // rail's very edges are faded out, like the rest out of sight.
    expect(shown[30]).toBe(1);
    expect(shown[0]).toBe(0);
    expect(shown[59]).toBe(0);
    expect(shown.findIndex((value) => value > 0)).toBe(21);
    expect(shown.filter((value) => value > 0)).toHaveLength(19);
    // Both edges have more past them, so both fade, and by as much.
    expect(shown[21]).toBeLessThan(1);
    expect(shown[39]).toBe(shown[21]);
  });

  it("keeps the first bars whole at the start of the page", () => {
    const { container } = render(<TableOfContents items={MANY} activeId="s0" />);
    const shown = bars(container).map((bar) => Number(bar.style.opacity));
    expect(shown[0]).toBe(1);
    expect(shown[19]).toBeLessThan(1);
    expect(shown[20]).toBe(0);
  });

  it("opens a list that scrolls inside the view, under the scroll fade", () => {
    const { container } = render(<TableOfContents items={MANY} activeId="s30" />);
    fireEvent.click(nav(container));
    const list = container.querySelector<HTMLElement>("[data-slot=table-of-contents-list]")!;
    expect(nav(container).hasAttribute("data-open")).toBe(true);
    // The list keeps 8px from the window's edges, and scrolls inside that.
    expect(list.style.maxHeight).toBe("232px");
    expect(list.className).toContain("scroll-fade");
    expect(list.className).toContain("overflow-y-auto");
  });

  it("crops the text to the list's view while it scales, and leaves it to the scroll once open", async () => {
    const { container } = render(<TableOfContents items={MANY} activeId="s30" />);
    const labels = Array.from(
      container.querySelectorAll<HTMLElement>("[data-slot=table-of-contents-label]")
    );
    let cropped = false;
    const observer = new MutationObserver(() => {
      if (labels.some((label) => label.style.clipPath.startsWith("inset("))) cropped = true;
    });
    observer.observe(container, { attributes: true, attributeFilter: ["style"], subtree: true });
    fireEvent.click(nav(container));
    await waitFor(() => expect(labels[30].style.transform).toBe("none"));
    observer.disconnect();
    expect(cropped).toBe(true);
    expect(labels.every((label) => label.style.clipPath === "none")).toBe(true);
  });
});

describe("useHeadings", () => {
  it("lists the headings with an id and text once each, levels counted from the highest", async () => {
    function Article() {
      const article = useRef<HTMLElement>(null);
      const items = useHeadings(article);
      return (
        <>
          <article ref={article}>
            <h2 id="a">Alpha</h2>
            <h3 id="b">Beta</h3>
            <h3>No id</h3>
            <h3 id="empty"> </h3>
            <h3 id="b">Beta again</h3>
            <h2 id="c"> Gamma </h2>
          </article>
          <output>{JSON.stringify(items)}</output>
        </>
      );
    }
    const { container } = render(<Article />);
    await waitFor(() =>
      expect(JSON.parse(container.querySelector("output")!.textContent!)).toEqual([
        { id: "a", label: "Alpha", level: 1 },
        { id: "b", label: "Beta", level: 2 },
        { id: "c", label: "Gamma", level: 1 },
      ])
    );
  });

  it("follows a heading as its text is edited", async () => {
    function Article() {
      const article = useRef<HTMLElement>(null);
      const items = useHeadings(article);
      return (
        <>
          <article ref={article}>
            <h2 id="a">Alpha</h2>
          </article>
          <TableOfContents items={items} />
        </>
      );
    }
    const { container } = render(<Article />);
    await waitFor(() => expect(links(container)[0]?.textContent).toContain("Alpha"));
    container.querySelector("h2")!.firstChild!.textContent = "Renamed";
    await waitFor(() => expect(links(container)[0]?.textContent).toContain("Renamed"));
    container.querySelector("h2")!.textContent = "";
    await waitFor(() => expect(links(container)).toHaveLength(0));
  });
});
