"use client";

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type LabelHTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { nestedRadius, useShape } from "@/lib/shape-context";
import { useSize, type SizeVariant } from "@/lib/size-context";
import { inputClasses } from "@/components/ui/input";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";

// ---------------------------------------------------------------------------
// A numeric field in the Input's hairline, with the − and + buttons of
// Input type="number". It holds a number, not a string: typed text is parsed
// in the field's locale on blur or Enter, then clamped, and the field shows
// the value back through Intl.NumberFormat (currency, percent, units).
//
//   <NumberField defaultValue={12} min={0} aria-label="Padding" />
//
//   <NumberField defaultValue={200} min={0} step={10} format={{ style: "unit", unit: "millisecond" }}>
//     <NumberFieldScrubArea>Duration</NumberFieldScrubArea>
//     <NumberFieldGroup />
//   </NumberField>
//
// Steps land on the grid of the step used: from 12 with step 5, + goes to
// 15, not 17. Shift takes the large step, Alt the small one, on the keys,
// the buttons and the scrub label alike. Holding a button repeats.
// ---------------------------------------------------------------------------

// useLayoutEffect warns when rendered on the server; the effects here only
// sync refs for event handlers, so the server needs neither.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const EPSILON = 1e-9;
const HOLD_DELAY = 400;
const HOLD_INTERVAL = 60;

/** Decimal places of a number, scientific notation included (1e-7 → 7). */
function precisionOf(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const [mantissa, exponent] = String(n).toLowerCase().split("e");
  const decimals = (mantissa.split(".")[1] ?? "").length;
  return Math.max(0, decimals - Number(exponent ?? 0));
}

function roundTo(n: number, decimals: number): number {
  const factor = 10 ** Math.min(decimals, 15);
  return Math.round(n * factor) / factor;
}

/** The group, decimal and minus characters a locale writes numbers with. */
function separatorsFor(locale: string) {
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  const find = (type: string) => parts.find((p) => p.type === type)?.value;
  return { group: find("group") ?? ",", decimal: find("decimal") ?? ".", minus: find("minusSign") ?? "-" };
}

/** Typed text → number. null for an empty field, undefined for text that
 *  is not a number (the field then goes back to its last value). Group
 *  separators, currency symbols, units and % are dropped; a percent format
 *  reads "25" as 0.25, the value it would show as 25%. */
function parseNumber(text: string, locale: string, percent: boolean): number | null | undefined {
  const { group, decimal, minus } = separatorsFor(locale);
  let s = text.trim();
  if (s === "") return null;
  // Some locales group with a (narrow) no-break space, which people type as
  // a plain space.
  s = s.split(group).join("");
  if (/\s/.test(group)) s = s.replace(/\s/g, "");
  const negative = s.includes(minus) || s.includes("-") || s.includes("−");
  s = s.split(decimal).join(".");
  s = s.replace(/[^0-9.]/g, "");
  if (s === "" || s === "." || (s.match(/\./g)?.length ?? 0) > 1) return undefined;
  const n = Number(s) * (negative ? -1 : 1);
  if (!Number.isFinite(n)) return undefined;
  return percent ? n / 100 : n;
}

interface StepModifiers {
  shift?: boolean;
  alt?: boolean;
}

interface NumberFieldContextValue {
  inputId: string;
  value: number | null;
  text: string;
  draft: string | null;
  min?: number;
  max?: number;
  disabled: boolean;
  readOnly: boolean;
  steppers: boolean;
  size?: SizeVariant;
  inputMode: "numeric" | "decimal" | "text";
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  setDraft: (draft: string | null) => void;
  commitDraft: () => void;
  commit: (value: number | null) => void;
  stepBy: (direction: 1 | -1, modifiers?: StepModifiers) => void;
}

const NumberFieldContext = createContext<NumberFieldContextValue | null>(null);

function useNumberField(part: string) {
  const ctx = useContext(NumberFieldContext);
  if (!ctx) throw new Error(`<${part}> must be rendered inside <NumberField>.`);
  return ctx;
}

// Props the root hands to its input, so `<NumberField id aria-label />`
// works like an Input. Everything else lands on the root element.
type InputPassthrough =
  | "placeholder"
  | "required"
  | "autoFocus"
  | "aria-label"
  | "aria-labelledby"
  | "aria-describedby"
  | "aria-invalid";

interface NumberFieldProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | InputPassthrough>,
    Pick<InputHTMLAttributes<HTMLInputElement>, InputPassthrough> {
  /** The value, controlled. null is an empty field. */
  value?: number | null;
  /** The starting value, uncontrolled. */
  defaultValue?: number | null;
  /** Called with the new value after a step, a scrub, or a committed edit. */
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  /** One press of an arrow key or a button. Default 1, or 0.01 for a
   *  percent format (one percentage point). */
  step?: number;
  /** The step with Shift held, and on PageUp / PageDown. Default 10 × step. */
  largeStep?: number;
  /** The step with Alt held. Default step / 10. */
  smallStep?: number;
  /** Intl.NumberFormat options for the shown value: currency, percent,
   *  units, fraction digits. */
  format?: Intl.NumberFormatOptions;
  /** The locale for formatting and parsing. Default "en-US", so the server
   *  and the browser render the same text. */
  locale?: string;
  /** Pins the field to one step of the size ladder. Omitted, it follows
   *  the surrounding SizeProvider. */
  size?: SizeVariant;
  disabled?: boolean;
  readOnly?: boolean;
  /** Show the − and + buttons. Default true. */
  steppers?: boolean;
  /** The input's id, for a FieldLabel's htmlFor. */
  id?: string;
  /** Submits the value with a form under this name. */
  name?: string;
  /** Parts to compose (a NumberFieldScrubArea, a NumberFieldGroup).
   *  Omitted, the field renders its group alone. */
  children?: ReactNode;
}

const NumberField = forwardRef<HTMLDivElement, NumberFieldProps>(
  (
    {
      value: valueProp,
      defaultValue = null,
      onValueChange,
      min,
      max,
      step: stepProp,
      largeStep: largeStepProp,
      smallStep: smallStepProp,
      format,
      locale = "en-US",
      size,
      disabled = false,
      readOnly = false,
      steppers = true,
      id,
      name,
      placeholder,
      required,
      autoFocus,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledby,
      "aria-describedby": ariaDescribedby,
      "aria-invalid": ariaInvalid,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const controlled = valueProp !== undefined;
    const [uncontrolled, setUncontrolled] = useState<number | null>(defaultValue);
    const value = controlled ? valueProp : uncontrolled;
    const [draft, setDraftState] = useState<string | null>(null);

    const percent = format?.style === "percent";
    const step = stepProp ?? (percent ? 0.01 : 1);
    const largeStep = largeStepProp ?? step * 10;
    const smallStep = smallStepProp ?? step / 10;

    const formatter = useMemo(() => {
      try {
        return new Intl.NumberFormat(locale, format);
      } catch {
        // An option the runtime can't format (an unsanctioned unit, a typo)
        // falls back to plain numbers instead of taking the page down.
        return new Intl.NumberFormat(locale);
      }
    }, [locale, format]);
    const text = value == null ? "" : formatter.format(value);
    // Typed values keep what the format can show: a price stays 19.99 with
    // step 1, while the buttons step whole units.
    const typedPrecision = (formatter.resolvedOptions().maximumFractionDigits ?? 3) + (percent ? 2 : 0);

    // Event handlers (a held button's interval, a scrub) read the latest
    // value and settings from refs, so a step never starts from a stale one.
    const valueRef = useRef(value);
    const draftRef = useRef(draft);
    const config = useRef({ min, max, step, largeStep, smallStep, locale, percent, typedPrecision, controlled, onValueChange, disabled, readOnly });
    useIsoLayoutEffect(() => {
      valueRef.current = value;
      draftRef.current = draft;
      config.current = { min, max, step, largeStep, smallStep, locale, percent, typedPrecision, controlled, onValueChange, disabled, readOnly };
    });

    const setDraft = useCallback((next: string | null) => {
      draftRef.current = next;
      setDraftState(next);
    }, []);

    const clamp = useCallback((n: number) => {
      const { min: lo, max: hi } = config.current;
      return Math.min(hi ?? Infinity, Math.max(lo ?? -Infinity, n));
    }, []);

    const commit = useCallback(
      (next: number | null) => {
        const c = config.current;
        const clamped = next == null ? null : clamp(next);
        setDraft(null);
        if (clamped === valueRef.current) return;
        // Controlled, the parent's next render sets the ref: a value it
        // turns down never becomes the base of the next step.
        if (!c.controlled) {
          valueRef.current = clamped;
          setUncontrolled(clamped);
        }
        c.onValueChange?.(clamped);
      },
      [clamp, setDraft]
    );

    /** The value a step starts from: a pending edit wins over the stored one. */
    const currentValue = useCallback((): number | null => {
      const pending = draftRef.current;
      if (pending == null) return valueRef.current;
      const c = config.current;
      const parsed = parseNumber(pending, c.locale, c.percent);
      return parsed === undefined ? valueRef.current : parsed == null ? null : roundTo(parsed, c.typedPrecision);
    }, []);

    const commitDraft = useCallback(() => {
      if (draftRef.current == null) return;
      commit(currentValue());
    }, [commit, currentValue]);

    const stepBy = useCallback(
      (direction: 1 | -1, modifiers: StepModifiers = {}) => {
        const c = config.current;
        if (c.disabled || c.readOnly) return;
        const amount = modifiers.shift ? c.largeStep : modifiers.alt ? c.smallStep : c.step;
        const base = c.min ?? 0;
        const from = currentValue() ?? 0;
        // Land on the next line of the grid this step draws from `base`.
        const k = (from - base) / amount;
        const index = direction > 0 ? Math.floor(k + EPSILON) + 1 : Math.ceil(k - EPSILON) - 1;
        const next = roundTo(base + index * amount, Math.max(precisionOf(amount), precisionOf(base)));
        commit(next);
      },
      [commit, currentValue]
    );

    const integer = precisionOf(step) === 0 && !percent && (format?.maximumFractionDigits ?? 0) === 0;
    const inputMode = min != null && min >= 0 ? (integer ? "numeric" : "decimal") : "text";

    const ctx: NumberFieldContextValue = {
      inputId,
      value,
      text,
      draft,
      min,
      max,
      disabled,
      readOnly,
      steppers,
      size,
      inputMode,
      inputProps: {
        placeholder,
        required,
        autoFocus,
        "aria-label": ariaLabel,
        "aria-labelledby": ariaLabelledby,
        "aria-describedby": ariaDescribedby,
        "aria-invalid": ariaInvalid,
      },
      setDraft,
      commitDraft,
      commit,
      stepBy,
    };

    return (
      <NumberFieldContext.Provider value={ctx}>
        <div
          ref={ref}
          data-slot="number-field"
          data-disabled={disabled || undefined}
          // Label above the field, 4px apart, like a vertical Field.
          className={cn("flex w-full min-w-0 flex-col gap-1", className)}
          {...props}
        >
          {children ?? <NumberFieldGroup />}
          {name && <input type="hidden" name={name} value={value ?? ""} disabled={disabled} />}
        </div>
      </NumberFieldContext.Provider>
    );
  }
);
NumberField.displayName = "NumberField";

interface NumberFieldGroupProps extends HTMLAttributes<HTMLSpanElement> {
  /** Replaces the input and its buttons. */
  children?: ReactNode;
}

/** The field itself: the input, with the − and + buttons inset at its
 *  right end. */
const NumberFieldGroup = forwardRef<HTMLSpanElement, NumberFieldGroupProps>(
  ({ className, children, ...props }, ref) => {
    const ctx = useNumberField("NumberFieldGroup");
    const compact = useSize(ctx.size).variant === "compact";
    return (
      <span
        ref={ref}
        data-slot="number-field-group"
        className={cn("relative block w-full min-w-0", className)}
        {...props}
      >
        {children ?? (
          <>
            <NumberFieldInput />
            {ctx.steppers && (
              <NumberFieldSteppers compact={compact}>
                <NumberFieldDecrement />
                <NumberFieldIncrement />
              </NumberFieldSteppers>
            )}
          </>
        )}
      </span>
    );
  }
);
NumberFieldGroup.displayName = "NumberFieldGroup";

// The − and + share one fill that glides between them, like any row of
// fluid-hover items. A button at its bound is disabled and never lights.
const StepperHoverContext = createContext<((index: number, el: HTMLElement | null) => void) | null>(null);

const isDisabledStepper = (el: HTMLElement) => (el as HTMLButtonElement).disabled;

function NumberFieldSteppers({ compact, children }: { compact: boolean; children: ReactNode }) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const shape = useShape();
  const hover = useFluidHover(containerRef, { axis: "x", isItemDisabled: isDisabledStepper });
  // Corners nested inside the field's, from the 4px (2px) inset.
  const radius = nestedRadius(shape.bgRadius, compact ? 2 : 4);
  return (
    <span
      ref={containerRef}
      data-slot="number-field-steppers"
      className="absolute inset-y-0 my-auto flex h-fit items-center"
      // The buttons sit inset like segmented tabs: 4px from the edge, 2px
      // compact, the same as Input type="number".
      style={{ right: compact ? 2 : 4, ["--stepper-radius" as string]: `${radius}px` }}
      onMouseEnter={hover.handlers.onMouseEnter}
      onMouseMove={hover.handlers.onMouseMove}
      onMouseLeave={hover.handlers.onMouseLeave}
    >
      <FluidHoverHighlight hover={hover} className="[border-radius:var(--stepper-radius)]" />
      <StepperHoverContext.Provider value={hover.registerItem}>{children}</StepperHoverContext.Provider>
    </span>
  );
}

type NumberFieldInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "type" | "size"
>;

const NumberFieldInput = forwardRef<HTMLInputElement, NumberFieldInputProps>(
  ({ className, style, onChange, onBlur, onKeyDown, ...props }, ref) => {
    const ctx = useNumberField("NumberFieldInput");
    const shape = useShape();
    const sizeClasses = useSize(ctx.size);
    const compact = sizeClasses.variant === "compact";

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || e.nativeEvent.isComposing) return;
      const modifiers = { shift: e.shiftKey, alt: e.altKey };
      switch (e.key) {
        case "ArrowUp":
        case "ArrowDown":
          e.preventDefault();
          ctx.stepBy(e.key === "ArrowUp" ? 1 : -1, modifiers);
          break;
        case "PageUp":
        case "PageDown":
          e.preventDefault();
          ctx.stepBy(e.key === "PageUp" ? 1 : -1, { shift: true });
          break;
        case "Home":
        case "End": {
          const bound = e.key === "Home" ? ctx.min : ctx.max;
          // Without the bound, Home and End keep moving the caret.
          if (bound == null || ctx.readOnly) break;
          e.preventDefault();
          ctx.commit(bound);
          break;
        }
        case "Enter":
          // Commits, and lets the key go on to submit a form.
          ctx.commitDraft();
          break;
        case "Escape":
          if (ctx.draft != null) {
            e.preventDefault();
            ctx.setDraft(null);
          }
          break;
      }
    };

    return (
      <input
        ref={ref}
        id={ctx.inputId}
        type="text"
        role="spinbutton"
        inputMode={ctx.inputMode}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        data-slot="number-field-input"
        disabled={ctx.disabled}
        readOnly={ctx.readOnly}
        aria-valuenow={ctx.value ?? undefined}
        aria-valuemin={ctx.min}
        aria-valuemax={ctx.max}
        aria-valuetext={ctx.text || undefined}
        {...ctx.inputProps}
        value={ctx.draft ?? ctx.text}
        onChange={(e) => {
          onChange?.(e);
          ctx.setDraft(e.target.value);
        }}
        onBlur={(e) => {
          onBlur?.(e);
          ctx.commitDraft();
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          inputClasses,
          shape.input,
          sizeClasses.control,
          sizeClasses.px,
          sizeClasses.field,
          // Digits of one width, so a stepped value never shifts its
          // neighbors.
          "tabular-nums",
          // Room for both buttons, their inset and the gap before the text:
          // 4 + 28 + 28 + 8, 2 + 24 + 24 + 4 compact.
          ctx.steppers && (compact ? "pr-[54px]" : "pr-[68px]"),
          className
        )}
        style={{ fontVariationSettings: fontWeights.normal, ...style }}
        {...props}
      />
    );
  }
);
NumberFieldInput.displayName = "NumberFieldInput";

interface NumberFieldStepperProps extends Omit<HTMLAttributes<HTMLButtonElement>, "children"> {
  children?: ReactNode;
}

function useStepper(direction: 1 | -1) {
  const ctx = useNumberField(direction === 1 ? "NumberFieldIncrement" : "NumberFieldDecrement");
  const timers = useRef<{ delay?: number; repeat?: number; stop?: () => void }>({});

  const stop = useCallback(() => {
    window.clearTimeout(timers.current.delay);
    window.clearInterval(timers.current.repeat);
    if (timers.current.stop) {
      window.removeEventListener("pointerup", timers.current.stop);
      window.removeEventListener("pointercancel", timers.current.stop);
      window.removeEventListener("blur", timers.current.stop);
    }
    timers.current = {};
  }, []);
  useEffect(() => stop, [stop]);

  const atBound =
    ctx.value != null &&
    (direction === 1 ? ctx.max != null && ctx.value >= ctx.max : ctx.min != null && ctx.value <= ctx.min);
  const disabled = ctx.disabled || ctx.readOnly || atBound;

  // A press steps once, then repeats while held: 400ms, then every 60ms.
  // Stepping on pointerdown (not click) keeps focus in the input and starts
  // the repeat from the same press.
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || disabled) return;
    e.preventDefault();
    stop();
    const modifiers = { shift: e.shiftKey, alt: e.altKey };
    ctx.stepBy(direction, modifiers);
    timers.current.delay = window.setTimeout(() => {
      timers.current.repeat = window.setInterval(() => ctx.stepBy(direction, modifiers), HOLD_INTERVAL);
    }, HOLD_DELAY);
    timers.current.stop = stop;
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
  };

  return { ctx, disabled, onPointerDown, stop };
}

function makeStepper(direction: 1 | -1, displayName: string) {
  const Stepper = forwardRef<HTMLButtonElement, NumberFieldStepperProps>(
    ({ className, style, children, onPointerDown, onClick, ...props }, ref) => {
      const { ctx, disabled, onPointerDown: startHold } = useStepper(direction);
      const registerItem = useContext(StepperHoverContext);
      const ownRef = useRef<HTMLButtonElement | null>(null);
      useRegisterFluidHoverItem(registerItem ?? undefined, direction === 1 ? 1 : 0, ownRef as RefObject<HTMLElement | null>);
      const icons = useIcons();
      const Icon = direction === 1 ? icons.plus : icons.minus;
      const shape = useShape();
      const sizeClasses = useSize(ctx.size);
      const compact = sizeClasses.variant === "compact";
      // Corners nested inside the field's, from the 4px (2px) inset.
      const radius = nestedRadius(shape.bgRadius, compact ? 2 : 4);
      return (
        <button
          ref={(node) => {
            ownRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          type="button"
          // Arrow keys already step the focused input, so the buttons stay
          // out of the tab order and keep focus where it is.
          tabIndex={-1}
          aria-label={direction === 1 ? "Increase" : "Decrease"}
          aria-controls={ctx.inputId}
          disabled={disabled}
          data-slot={direction === 1 ? "number-field-increment" : "number-field-decrement"}
          onPointerDown={(e) => {
            onPointerDown?.(e);
            if (!e.defaultPrevented) startHold(e);
          }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            onClick?.(e);
            // A click without a pointer press (assistive tech, a keyboard
            // on the focused button) steps once.
            if (e.detail === 0 && !disabled) ctx.stepBy(direction, { shift: e.shiftKey, alt: e.altKey });
          }}
          className={cn(
            "relative flex shrink-0 cursor-pointer items-center justify-center text-muted-foreground outline-none",
            "transition-colors duration-80 hover:text-foreground active:bg-active",
            // Inside the field the shared fill lights them; alone, their own.
            !registerItem && "hover:bg-hover",
            "disabled:pointer-events-none disabled:opacity-50",
            compact ? "size-6" : "size-7",
            className
          )}
          style={{ borderRadius: radius, ...style }}
          {...props}
        >
          {children ?? <Icon size={sizeClasses.icon} strokeWidth={1.5} aria-hidden />}
        </button>
      );
    }
  );
  Stepper.displayName = displayName;
  return Stepper;
}

const NumberFieldDecrement = makeStepper(-1, "NumberFieldDecrement");
const NumberFieldIncrement = makeStepper(1, "NumberFieldIncrement");

interface NumberFieldScrubAreaProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** Pixels of horizontal drag per step. Default 4. */
  pixelsPerStep?: number;
}

/** The field's label, and a handle: drag it sideways to scrub the value,
 *  one step every few pixels (Shift and Alt change the step mid-drag). A
 *  click without a drag focuses the input, like any label. */
const NumberFieldScrubArea = forwardRef<HTMLLabelElement, NumberFieldScrubAreaProps>(
  (
    {
      pixelsPerStep = 4,
      className,
      style,
      children,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onClick,
      ...props
    },
    ref
  ) => {
    const ctx = useNumberField("NumberFieldScrubArea");
    const sizeClasses = useSize(ctx.size);
    const [scrubbing, setScrubbing] = useState(false);
    const drag = useRef<{ id: number; lastX: number; acc: number; moved: boolean } | null>(null);
    // A drag ends with a click on the label; that click must not focus the
    // input (the drag was the whole gesture).
    const swallowClick = useRef(false);
    const inert = ctx.disabled || ctx.readOnly;

    const end = (e: PointerEvent<HTMLLabelElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      swallowClick.current = d.moved;
      drag.current = null;
      setScrubbing(false);
    };

    return (
      <label
        ref={ref}
        htmlFor={ctx.inputId}
        data-slot="number-field-scrub-area"
        data-scrubbing={scrubbing || undefined}
        className={cn(
          // One grid cell for the label and its semibold ghost, so the
          // weight change while scrubbing never shifts the layout.
          "inline-grid w-fit select-none",
          sizeClasses.type.body,
          "text-muted-foreground transition-colors duration-80",
          inert
            ? "opacity-50"
            : // Vertical swipes still scroll the page on touch; sideways ones scrub.
              "cursor-ew-resize touch-pan-y hover:text-foreground data-[scrubbing]:text-foreground",
          className
        )}
        style={style}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          if (e.defaultPrevented || inert || e.button !== 0) return;
          // A pending edit becomes the value the scrub starts from.
          ctx.commitDraft();
          drag.current = { id: e.pointerId, lastX: e.clientX, acc: 0, moved: false };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          onPointerMove?.(e);
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          d.acc += e.clientX - d.lastX;
          d.lastX = e.clientX;
          while (Math.abs(d.acc) >= pixelsPerStep) {
            const direction = d.acc > 0 ? 1 : -1;
            ctx.stepBy(direction, { shift: e.shiftKey, alt: e.altKey });
            d.acc -= direction * pixelsPerStep;
            if (!d.moved) {
              d.moved = true;
              setScrubbing(true);
            }
          }
        }}
        onPointerUp={(e) => {
          onPointerUp?.(e);
          end(e);
        }}
        onPointerCancel={(e) => {
          onPointerCancel?.(e);
          end(e);
        }}
        onClick={(e) => {
          onClick?.(e);
          if (swallowClick.current) {
            swallowClick.current = false;
            e.preventDefault();
          }
        }}
        {...props}
      >
        <span
          className="col-start-1 row-start-1 transition-[font-variation-settings] duration-80"
          style={{ fontVariationSettings: scrubbing ? fontWeights.semibold : fontWeights.normal }}
        >
          {children}
        </span>
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1"
          style={{ fontVariationSettings: fontWeights.semibold }}
        >
          {children}
        </span>
      </label>
    );
  }
);
NumberFieldScrubArea.displayName = "NumberFieldScrubArea";

export {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldScrubArea,
  parseNumber,
};
export type {
  NumberFieldProps,
  NumberFieldGroupProps,
  NumberFieldInputProps,
  NumberFieldStepperProps,
  NumberFieldScrubAreaProps,
};
