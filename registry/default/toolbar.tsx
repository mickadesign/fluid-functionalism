"use client";

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type Ref,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { useShape } from "@/lib/shape-context";
import { SizeProvider, useSizeVariant, type SizeVariant } from "@/lib/size-context";
import { useFluidHover, useRegisterFluidHoverItem, type ItemRect } from "@/hooks/use-fluid-hover";
import { SelectionBackgrounds, useMergeSplitBlocks, useSelectionRuns } from "@/hooks/use-merge-split";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipGroup, type TooltipSide } from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// A row (or column) of related controls with one tab stop. Arrow keys move
// focus between the items, Home and End jump to the ends, disabled items are
// skipped. The items are the library's ghost Button, so they press, thicken
// their icons and show key caps exactly like any other button, and one
// fluid hover fill glides between them instead of each button lighting on
// its own. Icon buttons name themselves with `label`, which is also their
// tooltip; every tooltip in the toolbar shares one gliding bubble on one
// side. The toolbar also paints the pressed fills: pressed toggles that sit
// next to each other share one fill, which merges and splits like the
// checked rows of a CheckboxGroup, and the hover fill glides over them too,
// adding its opacity on top.
// ---------------------------------------------------------------------------

type ToolbarOrientation = "horizontal" | "vertical";

interface ToolbarContextValue {
  orientation: ToolbarOrientation;
  tooltipSide: TooltipSide;
  registerItem: (index: number, element: HTMLElement | null) => void;
  /** A fresh fluid hover index for an item, kept for its lifetime. */
  allocateIndex: () => number;
  /** Tells the toolbar which items are pressed: it paints their fills. */
  setPressed: (index: number, pressed: boolean) => void;
  /** The items the toolbar has measured, so it paints their pressed fill
   *  itself. Until then (the server HTML) a toggle draws its own. */
  painted: ReadonlySet<number>;
}

const ToolbarContext = createContext<ToolbarContextValue | null>(null);

/** Any element marked with this attribute joins the toolbar's arrow-key
 *  focus ring. ToolbarButton and ToolbarToggle set it for you. */
const ITEM_ATTR = "data-toolbar-item";

function isDisabledItem(element: HTMLElement) {
  return (
    element.matches(":disabled") ||
    element.getAttribute("aria-disabled") === "true" ||
    element.hasAttribute("data-disabled")
  );
}

function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (typeof ref === "function") ref(node);
      else if (ref) (ref as RefObject<T | null>).current = node;
    }
  };
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// The 2px seam between items, with a pixel of slack for rounding.
const SEAM = 3;

/** Numbers the measured items in the order they sit. Items a seam apart on
 *  one line get consecutive slots, so pressed neighbours read as one run;
 *  anything further (a separator, a custom child) skips slots, so a run
 *  never crosses it and no merge or split is ever played across it. */
function layoutSlots(rects: readonly (ItemRect | undefined)[], vertical: boolean) {
  const order: { rect: ItemRect; index: number }[] = [];
  rects.forEach((rect, index) => {
    if (rect && rect.width > 0 && rect.height > 0) order.push({ rect, index });
  });
  order.sort((a, b) => (vertical ? a.rect.top - b.rect.top : a.rect.left - b.rect.left));
  const slotRects: ItemRect[] = [];
  const slotOf = new Map<number, number>();
  let slot = 0;
  let prev: ItemRect | null = null;
  for (const { rect, index } of order) {
    if (prev) {
      const gap = vertical
        ? rect.top - (prev.top + prev.height)
        : rect.left - (prev.left + prev.width);
      const offLine = vertical
        ? Math.abs(rect.left + rect.width / 2 - (prev.left + prev.width / 2))
        : Math.abs(rect.top + rect.height / 2 - (prev.top + prev.height / 2));
      slot += gap <= SEAM && gap >= -1 && offLine <= 1 ? 1 : 3;
    }
    slotRects[slot] = rect;
    slotOf.set(index, slot);
    prev = rect;
  }
  return { slotRects, slotOf };
}

// ─── Toolbar ──────────────────────────────────────────────────────────────

interface ToolbarProps extends HTMLAttributes<HTMLDivElement> {
  /** Which arrow keys move focus and which way the items stack. */
  orientation?: ToolbarOrientation;
  /** Whether arrowing past the last item returns to the first. */
  loop?: boolean;
  /** `outline` draws a hairline frame 4px around the items; `ghost` draws
   *  nothing, for a toolbar that sits inside another surface. */
  variant?: "outline" | "ghost";
  /** Pins every item to one step of the size ladder. Omitted, the toolbar
   *  follows the surrounding SizeProvider. */
  size?: SizeVariant;
  /** The side every tooltip in the toolbar opens on. Defaults to top for a
   *  horizontal toolbar and right for a vertical one. */
  tooltipSide?: TooltipSide;
}

const Toolbar = forwardRef<HTMLDivElement, ToolbarProps>(
  (
    {
      orientation = "horizontal",
      loop = true,
      variant = "outline",
      size,
      tooltipSide,
      className,
      style,
      children,
      onKeyDown,
      onFocus,
      ...props
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const shape = useShape();
    const hover = useFluidHover(containerRef, {
      axis: orientation === "vertical" ? "y" : "x",
      isItemDisabled: isDisabledItem,
    });
    const { registerItem } = hover;

    const nextIndex = useRef(0);
    const allocateIndex = useCallback(() => nextIndex.current++, []);
    const [pressed, setPressedSet] = useState<ReadonlySet<number>>(() => new Set());
    const setPressed = useCallback((index: number, on: boolean) => {
      setPressedSet((prev) => {
        if (prev.has(index) === on) return prev;
        const next = new Set(prev);
        if (on) next.add(index);
        else next.delete(index);
        return next;
      });
    }, []);

    // The pressed fills. Pressed toggles next to each other share one: a
    // run of them is one block, and pressing or releasing the toggle
    // between two runs merges or splits their fills. The hover fill lies
    // over them and glides across pressed and unpressed items alike, so a
    // pressed toggle under the pointer reads a step darker, as a checked
    // row does.
    const vertical = orientation === "vertical";
    // From the last complete measurement, not gated on a pending one: a
    // resize must not hand the fills back to the buttons and take them again.
    const { itemRects } = hover;
    const { slotRects, slotOf } = useMemo(() => layoutSlots(itemRects, vertical), [itemRects, vertical]);
    const painted = useMemo<ReadonlySet<number>>(() => new Set(slotOf.keys()), [slotOf]);
    const pressedSlots: number[] = [];
    for (const index of pressed) {
      const slot = slotOf.get(index);
      if (slot !== undefined) pressedSlots.push(slot);
    }
    const runs = useSelectionRuns(pressedSlots);
    const blocks = useMergeSplitBlocks(runs, slotRects, shape.bgRadius, vertical ? "y" : "x");

    // One tab stop: the item focused last, else the first enabled one.
    // Written to the DOM directly so items added, removed or disabled later
    // (a MutationObserver re-runs it) keep exactly one stop.
    const stopRef = useRef<HTMLElement | null>(null);
    const items = useCallback(() => {
      const container = containerRef.current;
      if (!container) return [];
      return Array.from(container.querySelectorAll<HTMLElement>(`[${ITEM_ATTR}]`)).filter(
        (el) => el.closest('[role="toolbar"]') === container
      );
    }, []);
    const syncTabStops = useCallback(() => {
      const all = items();
      const enabled = all.filter((el) => !isDisabledItem(el));
      const stop =
        stopRef.current && enabled.includes(stopRef.current) ? stopRef.current : enabled[0];
      for (const el of all) el.tabIndex = el === stop ? 0 : -1;
    }, [items]);

    useIsoLayoutEffect(() => {
      syncTabStops();
      const container = containerRef.current;
      if (!container || typeof MutationObserver === "undefined") return;
      const observer = new MutationObserver(syncTabStops);
      observer.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled", "aria-disabled", "data-disabled"],
      });
      return () => observer.disconnect();
    }, [syncTabStops]);

    const handleFocus = (e: FocusEvent<HTMLDivElement>) => {
      onFocus?.(e);
      const item = (e.target as HTMLElement).closest<HTMLElement>(`[${ITEM_ATTR}]`);
      if (item && item.closest('[role="toolbar"]') === containerRef.current) {
        stopRef.current = item;
        syncTabStops();
      }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const current = (e.target as HTMLElement).closest<HTMLElement>(`[${ITEM_ATTR}]`);
      // Keys typed into a field inside the toolbar stay the field's.
      if (!current || current !== e.target) return;
      const prevKey = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
      const nextKey = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
      const enabled = items().filter((el) => !isDisabledItem(el));
      if (enabled.length === 0) return;
      const at = enabled.indexOf(current);
      let target: HTMLElement | undefined;
      if (e.key === nextKey) {
        target = at === enabled.length - 1 ? (loop ? enabled[0] : undefined) : enabled[at + 1];
      } else if (e.key === prevKey) {
        target = at <= 0 ? (loop ? enabled[enabled.length - 1] : undefined) : enabled[at - 1];
      } else if (e.key === "Home") {
        target = enabled[0];
      } else if (e.key === "End") {
        target = enabled[enabled.length - 1];
      } else {
        return;
      }
      e.preventDefault();
      target?.focus();
    };

    const context = useMemo<ToolbarContextValue>(
      () => ({
        orientation,
        tooltipSide: tooltipSide ?? (orientation === "vertical" ? "right" : "top"),
        registerItem,
        allocateIndex,
        setPressed,
        painted,
      }),
      [orientation, tooltipSide, registerItem, allocateIndex, setPressed, painted]
    );

    const outline = variant === "outline";
    // The frame sits 4px around the items plus its 1px hairline, so its
    // corners are the items' corners pushed out by 5px.
    const frameRadius =
      shape.variant === "pill" ? 9999 : shape.variant === "sharp" ? shape.bgRadius : shape.bgRadius + 5;

    const toolbar = (
      <div
        ref={mergeRefs(ref, containerRef)}
        role="toolbar"
        aria-orientation={vertical ? "vertical" : undefined}
        data-slot="toolbar"
        data-orientation={orientation}
        className={cn(
          // 2px between items: the shared-scope seam the fill holds across.
          "relative inline-flex w-fit gap-0.5",
          vertical ? "flex-col items-stretch" : "flex-row items-center",
          outline && "border border-border p-1",
          className
        )}
        style={outline ? { borderRadius: frameRadius, ...style } : style}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onMouseEnter={hover.handlers.onMouseEnter}
        onMouseMove={hover.handlers.onMouseMove}
        onMouseLeave={hover.handlers.onMouseLeave}
        onClick={hover.handlers.onClick}
        {...props}
      >
        <SelectionBackgrounds blocks={blocks} />
        <FluidHoverHighlight hover={hover} className={shape.button} />
        <ToolbarContext.Provider value={context}>
          <TooltipGroup>{children}</TooltipGroup>
        </ToolbarContext.Provider>
      </div>
    );

    return size ? <SizeProvider size={size}>{toolbar}</SizeProvider> : toolbar;
  }
);
Toolbar.displayName = "Toolbar";

// ─── Items ────────────────────────────────────────────────────────────────

/** Joins an item to the toolbar's fluid hover for its lifetime. */
function useToolbarItem(ref: RefObject<HTMLElement | null>, pressed: boolean) {
  const ctx = useContext(ToolbarContext);
  const [index] = useState(() => ctx?.allocateIndex());
  useRegisterFluidHoverItem(ctx?.registerItem, index, ref);
  const setPressed = ctx?.setPressed;
  // Before paint, so the toolbar's fill shows on the frame of the press.
  useIsoLayoutEffect(() => {
    if (!setPressed || index === undefined) return;
    setPressed(index, pressed);
    return () => setPressed(index, false);
  }, [setPressed, index, pressed]);
  // Whether the toolbar paints this item's pressed fill.
  const painted = index !== undefined && !!ctx?.painted.has(index);
  return { ctx, painted };
}

// The toolbar's fill is the hover treatment, so the button's own hover
// fill steps aside (its press and held fills stay).
const overlayHover =
  "[&:hover:not(:active)>span:first-child]:bg-transparent [&:hover:not(:active)>span:first-child]:shadow-[0_0_0_1px_transparent]";

// A pressed toggle whose fill the toolbar paints draws none of its own, in
// any state, and hands over without a fade: two fills one over the other
// would read darker for those frames.
const paintedFill =
  "[&>span:first-child]:bg-transparent! [&>span:first-child]:shadow-none! [&>span:first-child]:transition-none!";

interface ToolbarButtonProps extends Omit<ButtonProps, "variant" | "size"> {
  /** Makes it an icon button: the name read by assistive tech and the
   *  tooltip, with the icon as children. Leave it out for a text button. */
  label?: string;
  /** A keystroke shown in the tooltip (an icon button) or at the button's
   *  end (a text button). Shows only: bind the keys yourself. */
  shortcut?: string | readonly string[];
}

interface ToolbarItemInternalProps extends ToolbarButtonProps {
  pressedState?: boolean;
  role?: string;
}

const ToolbarItem = forwardRef<HTMLButtonElement, ToolbarItemInternalProps>(
  ({ label, shortcut, pressedState, className, children, ...props }, ref) => {
    const itemRef = useRef<HTMLButtonElement>(null);
    const pressed = !!pressedState;
    const { ctx, painted } = useToolbarItem(itemRef, pressed);
    const compact = useSizeVariant() === "compact";
    const expanded = (props as { "aria-expanded"?: boolean | "true" | "false" })["aria-expanded"];
    const held = pressed || expanded === true || expanded === "true";
    const iconOnly = label != null;

    const button = (
      <Button
        ref={mergeRefs(ref, itemRef)}
        variant="ghost"
        size={iconOnly ? (compact ? "icon-compact" : "icon") : compact ? "compact" : "default"}
        active={pressed && !painted}
        aria-label={iconOnly ? label : undefined}
        shortcut={iconOnly ? undefined : shortcut}
        {...{ [ITEM_ATTR]: "" }}
        data-pressed={pressed || undefined}
        className={cn(
          !held && ctx && overlayHover,
          pressed && painted && paintedFill,
          pressed && "text-foreground",
          className
        )}
        {...props}
      >
        {children}
      </Button>
    );

    if (!iconOnly) return button;
    return (
      <Tooltip content={label} shortcut={shortcut} side={ctx?.tooltipSide}>
        {button}
      </Tooltip>
    );
  }
);
ToolbarItem.displayName = "ToolbarItem";

/** A button in the toolbar. */
const ToolbarButton = forwardRef<HTMLButtonElement, ToolbarButtonProps>((props, ref) => (
  <ToolbarItem ref={ref} {...props} />
));
ToolbarButton.displayName = "ToolbarButton";

// ─── Toggles and groups ───────────────────────────────────────────────────

interface ToolbarGroupContextValue {
  type: "single" | "multiple";
  value: readonly string[];
  toggle: (value: string) => void;
}

const ToolbarGroupContext = createContext<ToolbarGroupContextValue | null>(null);

interface ToolbarToggleProps extends Omit<ToolbarButtonProps, "onClick"> {
  /** Controlled pressed state, for a toggle outside a ToolbarGroup. */
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** Its value inside a ToolbarGroup with a `type`. */
  value?: string;
  onClick?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
}

/** A button that stays pressed: bold, a filter, a view. Inside a
 *  ToolbarGroup with a `type`, the group holds its state. */
const ToolbarToggle = forwardRef<HTMLButtonElement, ToolbarToggleProps>(
  ({ pressed: pressedProp, defaultPressed = false, onPressedChange, value, onClick, ...props }, ref) => {
    const group = useContext(ToolbarGroupContext);
    const inGroup = !!group && value !== undefined;
    const [own, setOwn] = useState(defaultPressed);
    const pressed = inGroup ? group.value.includes(value) : (pressedProp ?? own);
    const single = inGroup && group.type === "single";

    return (
      <ToolbarItem
        ref={ref}
        pressedState={pressed}
        role={single ? "radio" : undefined}
        aria-checked={single ? pressed : undefined}
        aria-pressed={single ? undefined : pressed}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          if (inGroup) {
            group.toggle(value);
            return;
          }
          if (pressedProp === undefined) setOwn(!pressed);
          onPressedChange?.(!pressed);
        }}
        {...props}
      />
    );
  }
);
ToolbarToggle.displayName = "ToolbarToggle";

type ToolbarGroupProps = HTMLAttributes<HTMLDivElement> &
  (
    | { type?: undefined; value?: never; defaultValue?: never; onValueChange?: never }
    | {
        /** One pressed toggle at a time (a radio group: alignment, a view). */
        type: "single";
        value?: string;
        defaultValue?: string;
        onValueChange?: (value: string) => void;
      }
    | {
        /** Any number of pressed toggles (bold, italic, underline). */
        type: "multiple";
        value?: string[];
        defaultValue?: string[];
        onValueChange?: (value: string[]) => void;
      }
  );

/** Groups related items under one name. With a `type`, its ToolbarToggles
 *  share one value: `single` works like a radio group, `multiple` like
 *  checkboxes. */
const ToolbarGroup = forwardRef<HTMLDivElement, ToolbarGroupProps>(
  ({ type, value, defaultValue, onValueChange, className, children, ...props }, ref) => {
    const orientation = useContext(ToolbarContext)?.orientation ?? "horizontal";
    const [own, setOwn] = useState<readonly string[]>(() =>
      defaultValue === undefined ? [] : Array.isArray(defaultValue) ? defaultValue : [defaultValue as string]
    );
    const current = useMemo<readonly string[]>(
      () => (value === undefined ? own : Array.isArray(value) ? value : [value as string]),
      [value, own]
    );

    const groupContext = useMemo<ToolbarGroupContextValue | null>(() => {
      if (!type) return null;
      return {
        type,
        value: current,
        toggle: (item) => {
          if (type === "single") {
            // A radio group: pressing the pressed one keeps it pressed.
            if (current[0] === item) return;
            if (value === undefined) setOwn([item]);
            (onValueChange as ((v: string) => void) | undefined)?.(item);
          } else {
            const next = current.includes(item)
              ? current.filter((v) => v !== item)
              : [...current, item];
            if (value === undefined) setOwn(next);
            (onValueChange as ((v: string[]) => void) | undefined)?.(next);
          }
        },
      };
    }, [type, current, value, onValueChange]);

    return (
      <div
        ref={ref}
        role={type === "single" ? "radiogroup" : "group"}
        data-slot="toolbar-group"
        className={cn(
          "flex gap-0.5",
          orientation === "vertical" ? "flex-col items-stretch" : "flex-row items-center",
          className
        )}
        {...props}
      >
        <ToolbarGroupContext.Provider value={groupContext}>{children}</ToolbarGroupContext.Provider>
      </div>
    );
  }
);
ToolbarGroup.displayName = "ToolbarGroup";

// ─── Separator ────────────────────────────────────────────────────────────

/** A hairline between groups of items. */
const ToolbarSeparator = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const vertical = useContext(ToolbarContext)?.orientation === "vertical";
    const compact = useSizeVariant() === "compact";
    return (
      <div
        ref={ref}
        role="separator"
        aria-orientation={vertical ? "horizontal" : "vertical"}
        data-slot="toolbar-separator"
        className={cn(
          "shrink-0 self-center bg-border",
          // 4px either side, on top of the items' 2px seam.
          vertical
            ? cn("mx-auto my-1 h-px", compact ? "w-4" : "w-5")
            : cn("mx-1 w-px", compact ? "h-4" : "h-5"),
          className
        )}
        {...props}
      />
    );
  }
);
ToolbarSeparator.displayName = "ToolbarSeparator";

export { Toolbar, ToolbarButton, ToolbarToggle, ToolbarGroup, ToolbarSeparator };
export type {
  ToolbarProps,
  ToolbarButtonProps,
  ToolbarToggleProps,
  ToolbarGroupProps,
  ToolbarOrientation,
};

// Exported for custom items: any element with this attribute joins the
// arrow-key focus ring.
export const TOOLBAR_ITEM_ATTR = ITEM_ATTR;
