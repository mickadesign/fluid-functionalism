// @vitest-environment jsdom
/**
 * Kbd: KbdGroup draws a combo for the platform (server guess ⌘, or what
 * ShortcutPlatform says), and useKeyboardShortcut answers the same string:
 * modifier combos inside fields, bare keys outside them, and only within
 * its scope or outside a data-keyboard-scope region.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { KbdGroup, useKeyboardShortcut } from "@/registry/default/kbd";
import { ShortcutPlatform } from "@/registry/default/lib/shortcut";

afterEach(cleanup);

const caps = (el: HTMLElement) => Array.from(el.querySelectorAll("kbd")).map((k) => k.textContent);

describe("KbdGroup", () => {
  it("draws mod as Ctrl off a Mac", () => {
    const { container } = render(
      <ShortcutPlatform mac={false}>
        <KbdGroup keys="mod+shift+p" />
      </ShortcutPlatform>
    );
    // jsdom's navigator is not a Mac, so the client snapshot agrees.
    expect(caps(container)).toEqual(["Ctrl", "Shift", "P"]);
  });

  it("draws pre-formatted caps as written and arrays one cap each", () => {
    const { container } = render(
      <>
        <KbdGroup keys="⌘K" />
        <KbdGroup keys={["Page Up"]} />
      </>
    );
    expect(caps(container)).toEqual(["⌘", "K", "Page Up"]);
  });
});

function Listener({ shortcut, onFire, scoped }: { shortcut: string; onFire: () => void; scoped?: boolean }) {
  const scope = useRef<HTMLDivElement>(null);
  useKeyboardShortcut(shortcut, onFire, scoped ? { scope } : undefined);
  return (
    <div>
      <div ref={scope}>
        <input aria-label="inside" />
      </div>
      <button>outside</button>
      <div data-keyboard-scope="">
        <button>demo</button>
      </div>
    </div>
  );
}

const press = (target: Element, init: KeyboardEventInit) => {
  (target as HTMLElement).focus();
  fireEvent.keyDown(target, init);
};

describe("useKeyboardShortcut", () => {
  it("fires a modifier combo inside a field and prevents the default", () => {
    const onFire = vi.fn();
    const { getByLabelText } = render(<Listener shortcut="mod+s" onFire={onFire} />);
    const input = getByLabelText("inside");
    input.focus();
    const ev = new KeyboardEvent("keydown", { key: "s", code: "KeyS", ctrlKey: true, bubbles: true, cancelable: true });
    input.dispatchEvent(ev);
    expect(onFire).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
  });

  it("keeps a bare key out of fields", () => {
    const onFire = vi.fn();
    const { getByLabelText, getByText } = render(<Listener shortcut="/" onFire={onFire} />);
    press(getByLabelText("inside"), { key: "/", code: "Slash" });
    expect(onFire).not.toHaveBeenCalled();
    press(getByText("outside"), { key: "/", code: "Slash" });
    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it("stands aside inside a keyboard scope it is not in", () => {
    const onFire = vi.fn();
    const { getByText } = render(<Listener shortcut="mod+s" onFire={onFire} />);
    press(getByText("demo"), { key: "s", code: "KeyS", metaKey: true });
    expect(onFire).not.toHaveBeenCalled();
  });

  it("answers only inside its scope when given one", () => {
    const onFire = vi.fn();
    const { getByLabelText, getByText } = render(<Listener shortcut="mod+s" onFire={onFire} scoped />);
    press(getByText("outside"), { key: "s", code: "KeyS", metaKey: true });
    expect(onFire).not.toHaveBeenCalled();
    press(getByLabelText("inside"), { key: "s", code: "KeyS", metaKey: true });
    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it("ignores key repeats", () => {
    const onFire = vi.fn();
    const { getByText } = render(<Listener shortcut="mod+s" onFire={onFire} />);
    press(getByText("outside"), { key: "s", code: "KeyS", metaKey: true, repeat: true });
    expect(onFire).not.toHaveBeenCalled();
  });
});
