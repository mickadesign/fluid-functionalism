// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggle,
} from "@/registry/default/toolbar";

afterEach(cleanup);

const key = (el: Element, k: string) => fireEvent.keyDown(el, { key: k });
const focused = () => document.activeElement as HTMLElement;

function Basic({ loop }: { loop?: boolean }) {
  return (
    <Toolbar aria-label="Formatting" loop={loop}>
      <ToolbarButton>Undo</ToolbarButton>
      <ToolbarButton disabled>Redo</ToolbarButton>
      <ToolbarSeparator />
      <ToolbarButton>Copy</ToolbarButton>
      <ToolbarButton>Paste</ToolbarButton>
    </Toolbar>
  );
}

describe("Toolbar", () => {
  it("has one tab stop, on the first enabled item", () => {
    render(<Basic />);
    const stops = screen.getAllByRole("button").filter((b) => b.tabIndex === 0);
    expect(stops.map((b) => b.textContent)).toEqual(["Undo"]);
    expect(screen.getByRole("toolbar")).toHaveProperty("ariaLabel", "Formatting");
  });

  it("moves focus with the arrows, skipping disabled items, and moves the tab stop", () => {
    render(<Basic />);
    const undo = screen.getByRole("button", { name: "Undo" });
    act(() => undo.focus());
    key(undo, "ArrowRight");
    expect(focused().textContent).toBe("Copy");
    expect(focused().tabIndex).toBe(0);
    expect(undo.tabIndex).toBe(-1);
    key(focused(), "ArrowLeft");
    expect(focused().textContent).toBe("Undo");
  });

  it("jumps with Home and End and loops at the ends", () => {
    render(<Basic />);
    const undo = screen.getByRole("button", { name: "Undo" });
    act(() => undo.focus());
    key(undo, "End");
    expect(focused().textContent).toBe("Paste");
    key(focused(), "ArrowRight");
    expect(focused().textContent).toBe("Undo");
    key(focused(), "Home");
    expect(focused().textContent).toBe("Undo");
  });

  it("stops at the ends without loop", () => {
    render(<Basic loop={false} />);
    const undo = screen.getByRole("button", { name: "Undo" });
    act(() => undo.focus());
    key(undo, "ArrowLeft");
    expect(focused()).toBe(undo);
  });

  it("uses Up and Down when vertical", () => {
    render(
      <Toolbar aria-label="Tools" orientation="vertical">
        <ToolbarButton>A</ToolbarButton>
        <ToolbarButton>B</ToolbarButton>
      </Toolbar>
    );
    expect(screen.getByRole("toolbar").getAttribute("aria-orientation")).toBe("vertical");
    const a = screen.getByRole("button", { name: "A" });
    act(() => a.focus());
    key(a, "ArrowRight");
    expect(focused()).toBe(a);
    key(a, "ArrowDown");
    expect(focused().textContent).toBe("B");
  });

  it("names icon buttons with their label", () => {
    render(
      <Toolbar aria-label="Tools">
        <ToolbarButton label="Bold" shortcut="⌘B">
          <svg />
        </ToolbarButton>
      </Toolbar>
    );
    expect(screen.getByRole("button", { name: "Bold" })).toBeTruthy();
  });
});

describe("ToolbarToggle", () => {
  it("toggles aria-pressed on its own", () => {
    render(
      <Toolbar aria-label="Tools">
        <ToolbarToggle>Bold</ToolbarToggle>
      </Toolbar>
    );
    const bold = screen.getByRole("button", { name: "Bold" });
    expect(bold.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(bold);
    expect(bold.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(bold);
    expect(bold.getAttribute("aria-pressed")).toBe("false");
  });

  it("follows a controlled pressed prop", () => {
    function Controlled() {
      const [on, setOn] = useState(true);
      return (
        <Toolbar aria-label="Tools">
          <ToolbarToggle pressed={on} onPressedChange={setOn}>
            Italic
          </ToolbarToggle>
        </Toolbar>
      );
    }
    render(<Controlled />);
    const italic = screen.getByRole("button", { name: "Italic" });
    expect(italic.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(italic);
    expect(italic.getAttribute("aria-pressed")).toBe("false");
  });

  it("works as a radio group in a single group", () => {
    render(
      <Toolbar aria-label="Tools">
        <ToolbarGroup type="single" defaultValue="left" aria-label="Alignment">
          <ToolbarToggle value="left">Left</ToolbarToggle>
          <ToolbarToggle value="center">Center</ToolbarToggle>
        </ToolbarGroup>
      </Toolbar>
    );
    expect(screen.getByRole("radiogroup", { name: "Alignment" })).toBeTruthy();
    const left = screen.getByRole("radio", { name: "Left" });
    const center = screen.getByRole("radio", { name: "Center" });
    expect(left.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(center);
    expect(center.getAttribute("aria-checked")).toBe("true");
    expect(left.getAttribute("aria-checked")).toBe("false");
    // Pressing the pressed one keeps it pressed.
    fireEvent.click(center);
    expect(center.getAttribute("aria-checked")).toBe("true");
  });

  it("presses any number in a multiple group", () => {
    const changes: string[][] = [];
    render(
      <Toolbar aria-label="Tools">
        <ToolbarGroup type="multiple" onValueChange={(v) => changes.push(v)}>
          <ToolbarToggle value="bold">Bold</ToolbarToggle>
          <ToolbarToggle value="italic">Italic</ToolbarToggle>
        </ToolbarGroup>
      </Toolbar>
    );
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    fireEvent.click(screen.getByRole("button", { name: "Italic" }));
    expect(changes).toEqual([["bold"], ["bold", "italic"]]);
    expect(screen.getByRole("button", { name: "Bold" }).getAttribute("aria-pressed")).toBe("true");
  });
});
