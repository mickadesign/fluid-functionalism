// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldScrubArea,
  parseNumber,
} from "@/registry/default/number-field";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const field = (name = "Seats") => screen.getByRole("spinbutton", { name }) as HTMLInputElement;

describe("NumberField keyboard", () => {
  it("steps with the arrows, Shift for 10, Alt for a tenth", () => {
    render(<NumberField defaultValue={5} aria-label="Seats" />);
    const input = field();
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("6");
    fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
    expect(input.value).toBe("10");
    fireEvent.keyDown(input, { key: "ArrowDown", altKey: true });
    expect(input.value).toBe("9.9");
    fireEvent.keyDown(input, { key: "PageUp" });
    expect(input.value).toBe("10");
  });

  it("lands on the step's grid", () => {
    render(<NumberField defaultValue={12} step={5} aria-label="Seats" />);
    const input = field();
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("15");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.value).toBe("5");
  });

  it("clamps to min and max, and Home / End jump there", () => {
    render(<NumberField defaultValue={2} min={1} max={3} aria-label="Seats" />);
    const input = field();
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("3");
    fireEvent.keyDown(input, { key: "Home" });
    expect(input.value).toBe("1");
    expect(input.getAttribute("aria-valuenow")).toBe("1");
    fireEvent.keyDown(input, { key: "End" });
    expect(input.value).toBe("3");
  });

  it("steps from the parent's value when it turns a change down", () => {
    function Capped() {
      const [value, setValue] = useState<number | null>(10);
      return (
        <NumberField
          value={value}
          onValueChange={(v) => v != null && v <= 10 && setValue(v)}
          aria-label="Seats"
        />
      );
    }
    render(<Capped />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field().value).toBe("10");
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(field().value).toBe("9");
  });

  it("calls onValueChange with numbers in controlled mode", () => {
    const seen: (number | null)[] = [];
    function Controlled() {
      const [value, setValue] = useState<number | null>(1);
      return (
        <NumberField
          value={value}
          onValueChange={(v) => {
            seen.push(v);
            setValue(v);
          }}
          aria-label="Seats"
        />
      );
    }
    render(<Controlled />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(seen).toEqual([2]);
    expect(field().value).toBe("2");
  });
});

describe("NumberField typing", () => {
  it("parses on blur, clamps, and reverts text that is not a number", () => {
    render(<NumberField defaultValue={10} min={0} max={100} aria-label="Seats" />);
    const input = field();
    fireEvent.change(input, { target: { value: "1,500" } });
    expect(input.value).toBe("1,500");
    fireEvent.blur(input);
    expect(input.value).toBe("100");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.blur(input);
    expect(input.value).toBe("100");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(input.value).toBe("");
  });

  it("commits on Enter and drops the edit on Escape", () => {
    render(<NumberField defaultValue={4} aria-label="Seats" />);
    const input = field();
    fireEvent.change(input, { target: { value: "7" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input.value).toBe("7");
    fireEvent.change(input, { target: { value: "9" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("7");
  });

  it("steps from a pending edit", () => {
    render(<NumberField defaultValue={1} aria-label="Seats" />);
    const input = field();
    fireEvent.change(input, { target: { value: "20" } });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("21");
  });
});

describe("NumberField format", () => {
  it("shows currency and reads it back", () => {
    render(<NumberField defaultValue={1200} format={{ style: "currency", currency: "USD" }} aria-label="Price" />);
    const input = field("Price");
    expect(input.value).toBe("$1,200.00");
    expect(input.getAttribute("aria-valuetext")).toBe("$1,200.00");
    fireEvent.change(input, { target: { value: "$19.99" } });
    fireEvent.blur(input);
    expect(input.value).toBe("$19.99");
  });

  it("steps a percent by one point", () => {
    render(<NumberField defaultValue={0.25} format={{ style: "percent" }} aria-label="Opacity" />);
    const input = field("Opacity");
    expect(input.value).toBe("25%");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("26%");
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.blur(input);
    expect(input.getAttribute("aria-valuenow")).toBe("0.5");
  });

  it("parses with the locale's separators", () => {
    expect(parseNumber("1.234,5", "de-DE", false)).toBe(1234.5);
    expect(parseNumber("-3", "en-US", false)).toBe(-3);
    expect(parseNumber("−3", "en-US", false)).toBe(-3);
    expect(parseNumber("", "en-US", false)).toBe(null);
    expect(parseNumber("1.2.3", "en-US", false)).toBe(undefined);
  });
});

describe("NumberField buttons", () => {
  it("step once on a click from assistive tech and disable at a bound", () => {
    render(<NumberField defaultValue={2} max={3} aria-label="Seats" />);
    fireEvent.click(screen.getByLabelText("Increase"));
    expect(field().value).toBe("3");
    expect((screen.getByLabelText("Increase") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByLabelText("Increase").getAttribute("tabindex")).toBe("-1");
  });

  it("repeat while held", () => {
    vi.useFakeTimers();
    render(<NumberField defaultValue={0} aria-label="Seats" />);
    const plus = screen.getByLabelText("Increase");
    fireEvent.pointerDown(plus, { button: 0 });
    expect(field().value).toBe("1");
    act(() => vi.advanceTimersByTime(400 + 60 * 3));
    expect(field().value).toBe("4");
    fireEvent.pointerUp(window);
    act(() => vi.advanceTimersByTime(600));
    expect(field().value).toBe("4");
  });

  it("can be hidden", () => {
    render(<NumberField defaultValue={2} steppers={false} aria-label="Seats" />);
    expect(screen.queryByLabelText("Increase")).toBeNull();
  });
});

describe("NumberFieldScrubArea", () => {
  it("labels the input and scrubs one step per 4px", () => {
    render(
      <NumberField defaultValue={10}>
        <NumberFieldScrubArea>Padding</NumberFieldScrubArea>
        <NumberFieldGroup />
      </NumberField>
    );
    const input = field("Padding");
    const label = screen.getByText("Padding", { selector: "span:not([aria-hidden])" }).parentElement!;
    fireEvent.pointerDown(label, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(label, { clientX: 112, pointerId: 1 });
    expect(input.value).toBe("13");
    expect(label.hasAttribute("data-scrubbing")).toBe(true);
    fireEvent.pointerMove(label, { clientX: 104, pointerId: 1 });
    expect(input.value).toBe("11");
    fireEvent.pointerUp(label, { pointerId: 1 });
    expect(label.hasAttribute("data-scrubbing")).toBe(false);
  });

  it("submits through a hidden input", () => {
    const { container } = render(<NumberField defaultValue={8} name="seats" aria-label="Seats" />);
    expect((container.querySelector('input[type=hidden][name=seats]') as HTMLInputElement).value).toBe("8");
  });
});
