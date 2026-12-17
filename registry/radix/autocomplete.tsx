"use client";

import {
  createContext,
  forwardRef,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { type IconComponent } from "@/lib/icon-context";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { spring, exitFallbackMs } from "@/lib/springs";
import {
  useFluidHover,
  useFluidHoverSelect,
  useRegisterFluidHoverItem,
  type FluidHoverActiveStore,
  type ItemRect,
} from "@/hooks/use-fluid-hover";
import { useShape, usePopupShape } from "@/lib/shape-context";
import { SizeProvider, useSize, type SizeVariant } from "@/lib/size-context";
import { Elevated } from "@/lib/elevated";
import {
  PopupShield,
  popupMotionClass,
  popupScrollAreaClass,
  popupViewportClass,
  isDisabledRow,
} from "@/lib/popup";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import {
  AutocompleteStateContext,
  AutocompleteClearButton,
  AutocompleteEmpty,
  AutocompleteFieldIcon,
  AutocompleteTrailingSpinner,
  AutocompleteDownHint,
  useAutocompleteShown,
  AutocompleteGhost,
  AutocompleteMatch,
  AutocompleteRowContent,
  AutocompleteStatus,
  autocompleteFieldClass,
  autocompleteInputClass,
  autocompleteInvalidClass,
  autocompleteRowClass,
  filterAutocompleteItems,
  handleCompletionKey,
  itemLabel,
  itemValue,
  resolveCompletion,
  useAutocompleteState,
  useIsoLayoutEffect,
  type AutocompleteEmptyProps,
  type AutocompleteItemData,
  type AutocompleteStateValue,
  type AutocompleteStatusProps,
  type Highlight,
} from "@/components/ui/autocomplete-core";

// ---------------------------------------------------------------------------
// Autocomplete
//
// A text field that suggests as you type. The value is the typed text; a
// suggestion only fills it. Radix has no combobox primitive, so this build
// composes Radix Popover (positioning, portal, outside-press and focus-out
// dismissal) with its own listbox: the input keeps DOM focus while the
// arrows move an aria-activedescendant highlight through the rows. Nothing
// is highlighted until an arrow key asks for it, so Enter on a plain query
// is the typed text, not a guess.
//
// The rest of the best suggestion shows inline after the caret with a Tab
// cap; Tab (or ArrowRight at the end of the text) takes it.
// ---------------------------------------------------------------------------

interface AutocompleteRadixContextValue {
  listId: string;
  setOpen: (open: boolean) => void;
  setHighlight: (next: Highlight | null) => void;
  highlightRef: React.RefObject<Highlight | null>;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  setFocused: (focused: boolean) => void;
}

const AutocompleteRadixContext = createContext<AutocompleteRadixContextValue | null>(null);

function useRadixContext() {
  const ctx = useContext(AutocompleteRadixContext);
  if (!ctx) throw new Error("Autocomplete parts must be inside <Autocomplete>");
  return ctx;
}

interface AutocompleteContentContextValue {
  registerItem: (index: number, element: HTMLElement | null) => void;
  activeStore: FluidHoverActiveStore;
}

const AutocompleteContentContext = createContext<AutocompleteContentContextValue | null>(null);

// Each rendered row learns its index from the list.
const AutocompleteItemIndexContext = createContext<number>(0);

// ---------------------------------------------------------------------------
// Autocomplete (root)
// ---------------------------------------------------------------------------

interface AutocompleteProps<T extends AutocompleteItemData = AutocompleteItemData> {
  children: ReactNode;
  /** The suggestions. Strings, or `{ value, label }` objects whose label
   *  fills the field. */
  items: readonly T[];
  /** The typed text. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Match a suggestion against the typed text. Defaults to a
   *  case-insensitive "contains" on the label, with labels that start with
   *  the text listed first. `null` shows `items` as given, for a list you
   *  filter yourself (an async search). */
  filter?: ((item: T, query: string) => boolean) | null;
  /** Show at most this many rows; AutocompleteStatus counts the rest. */
  limit?: number;
  /** Draw the rest of the best suggestion after the caret, with a Tab cap.
   *  @default true */
  inlineComplete?: boolean;
  /** Results are on their way: AutocompleteStatus says so and
   *  AutocompleteEmpty waits. */
  loading?: boolean;
  disabled?: boolean;
  /** Whether the list is open. Leave it out and the field opens and closes
   *  it on its own; set it to show the list without typing (a docs
   *  example at rest). */
  open?: boolean;
  /** The list's first open state, uncontrolled. @default false */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Pins the field and the list to one step of the size ladder. */
  size?: SizeVariant;
}

function Autocomplete<T extends AutocompleteItemData = AutocompleteItemData>({
  children,
  items,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  filter,
  limit,
  inlineComplete = true,
  loading = false,
  disabled = false,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  size,
}: AutocompleteProps<T>) {
  const listId = useId();
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const value = valueProp ?? internalValue;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp ?? internalOpen;
  const [focused, setFocused] = useState(false);
  // Reported only on a change: typing asks to open on every keystroke.
  const openRef = useRef(open);
  const onOpenChangeRef = useRef(onOpenChange);
  useIsoLayoutEffect(() => {
    openRef.current = open;
    onOpenChangeRef.current = onOpenChange;
  });
  const setOpenState = useCallback(
    (next: boolean) => {
      if (next === openRef.current) return;
      openRef.current = next;
      if (openProp === undefined) setInternalOpen(next);
      onOpenChangeRef.current?.(next);
    },
    [openProp]
  );
  const [highlight, setHighlightState] = useState<Highlight | null>(null);
  const highlightRef = useRef<Highlight | null>(null);

  const { visible, hiddenCount } = useMemo(
    () => filterAutocompleteItems(items, value, filter, limit),
    [items, value, filter, limit]
  );

  // A highlight past the rendered rows (a query that matches less, a list
  // that just shrank) would point aria-activedescendant at nothing.
  const safeHighlight = highlight && highlight.index < visible.length ? highlight : null;
  useIsoLayoutEffect(() => {
    highlightRef.current = safeHighlight;
  });

  const commit = useCallback(
    (next: string) => {
      if (valueProp === undefined) setInternalValue(next);
      onValueChange?.(next);
    },
    [valueProp, onValueChange]
  );

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    if (!next) setHighlightState(null);
  }, [setOpenState]);

  // Typing opens the list with nothing highlighted: Enter keeps the typed
  // text until an arrow key picks a row.
  const setValue = useCallback(
    (next: string) => {
      commit(next);
      setHighlightState(null);
      setOpenState(true);
    },
    [commit, setOpenState]
  );

  const accept = useCallback(
    (item: AutocompleteItemData) => {
      const label = itemLabel(item);
      commit(label);
      setHighlightState(null);
      setOpenState(false);
      requestAnimationFrame(() => {
        const el = inputRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(label.length, label.length);
      });
    },
    [commit, setOpenState]
  );

  const completion = resolveCompletion(visible, safeHighlight, value);

  const state = useMemo<AutocompleteStateValue>(
    () => ({
      value,
      open,
      disabled,
      loading,
      visible,
      hiddenCount,
      highlight: safeHighlight,
      completion,
      inlineComplete,
      accept,
      setValue,
      inputRef,
    }),
    [value, open, disabled, loading, visible, hiddenCount, safeHighlight, completion, inlineComplete, accept, setValue]
  );

  const radixCtx = useMemo<AutocompleteRadixContextValue>(
    () => ({ listId, setOpen, setHighlight: setHighlightState, highlightRef, anchorRef, setFocused }),
    [listId, setOpen]
  );

  // A size prop pins the whole compound (field + portalled popup: React
  // context crosses portals) to one step of the ladder.
  const root = (
    <AutocompleteStateContext.Provider value={state}>
      <AutocompleteRadixContext.Provider value={radixCtx}>
        {/* Always controlled by `open` so AutocompleteContent can drive the
            exit animation before the portal unmounts. Non-modal: the page
            keeps scrolling and the popup tracks its anchor. */}
        <PopoverPrimitive.Root open={open} onOpenChange={setOpen} modal={false}>
          {children}
        </PopoverPrimitive.Root>
        {/* The field stays live under the open list. Only while the field
            is in use: a list held open without focus (an example at rest)
            leaves the page's hover alone. */}
        <PopupShield
          open={focused && open && (visible.length > 0 || (!loading && value.trim() !== ""))}
          anchor={anchorRef}
        />
      </AutocompleteRadixContext.Provider>
    </AutocompleteStateContext.Provider>
  );

  return size ? <SizeProvider size={size}>{root}</SizeProvider> : root;
}

Autocomplete.displayName = "Autocomplete";

// ---------------------------------------------------------------------------
// AutocompleteInput: leading icon, text input with the inline completion,
// optional clear ✕.
// ---------------------------------------------------------------------------

interface AutocompleteInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "value" | "defaultValue" | "onChange"> {
  icon?: IconComponent;
  /** Tints the hairline red until the field is focused. */
  error?: boolean;
  /** Render a ✕ that empties the field. Its slot is always reserved so the
   *  field never changes width. @default false */
  clearable?: boolean;
}

const AutocompleteInput = forwardRef<HTMLInputElement, AutocompleteInputProps>(
  ({ className, icon, placeholder = "Search…", error, clearable = false, onKeyDown, ...props }, ref) => {
    const shape = useShape();
    const sizeClasses = useSize();
    const compact = sizeClasses.variant === "compact";
    const state = useAutocompleteState();
    const { value, open, disabled, visible, highlight, accept, setValue, inputRef } = state;
    const { listId, setOpen, setHighlight, anchorRef, setFocused } = useRadixContext();

    const handleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);
      // Keys that confirm or browse an IME conversion belong to the IME.
      if (e.defaultPrevented || disabled || e.nativeEvent.isComposing) return;
      if (handleCompletionKey(e, state)) return;
      const count = visible.length;
      // A disabled row is skipped by the arrows and refused by Enter.
      const rowDisabled = (i: number) =>
        document.getElementById(`${listId}-${i}`)?.getAttribute("aria-disabled") === "true";
      switch (e.key) {
        case "ArrowDown":
        case "ArrowUp": {
          e.preventDefault();
          const step = e.key === "ArrowDown" ? 1 : -1;
          // The next enabled row from `from`, or null past the end.
          const enabledFrom = (from: number) => {
            for (let i = from; i >= 0 && i < count; i += step) if (!rowDisabled(i)) return i;
            return null;
          };
          if (!open) {
            setOpen(true);
            // Rows still mounted from the last open are checked; rows that
            // mount with this open can't be, and Enter refuses them anyway.
            const first = count > 0 ? enabledFrom(step === 1 ? 0 : count - 1) : null;
            if (first != null) setHighlight({ index: first, keyboard: true });
            return;
          }
          if (count === 0) return;
          // Loop through the field: past the last row the highlight clears
          // (the input is the stop) and the next press wraps around.
          const current = highlight?.index ?? (step === 1 ? -1 : count);
          const next = enabledFrom(current + step);
          setHighlight(next == null ? null : { index: next, keyboard: true });
          return;
        }
        case "Enter": {
          if (!open) return;
          if (highlight && visible[highlight.index]) {
            e.preventDefault();
            if (!rowDisabled(highlight.index)) accept(visible[highlight.index]);
            return;
          }
          // No row chosen: the typed text stands, and a form still submits.
          setOpen(false);
          return;
        }
        case "Escape": {
          if (open) {
            e.preventDefault();
            setOpen(false);
          }
          return;
        }
        default:
          return;
      }
    };

    return (
      <PopoverPrimitive.Anchor asChild>
        <div
          ref={anchorRef}
          data-slot="autocomplete-field"
          data-disabled={disabled || undefined}
          data-popup-open={open || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // A press on the icon or padding focuses the input without
          // disturbing its caret.
          onMouseDown={(e) => {
            if (e.target === inputRef.current) return;
            if ((e.target as HTMLElement).closest("button")) return;
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className={cn(
            autocompleteFieldClass,
            sizeClasses.control,
            sizeClasses.gap,
            sizeClasses.px,
            shape.input,
            error && autocompleteInvalidClass,
            className
          )}
        >
          <AutocompleteFieldIcon icon={icon} />
          {/* One weight for the input and its completion overlay (inputs
              inherit font-variation-settings), so the overlay's invisible
              copy of the text ends exactly where the caret does. */}
          <span className="relative flex min-w-0 flex-1 self-stretch" style={{ fontVariationSettings: fontWeights.normal }}>
            <input
              ref={(node) => {
                inputRef.current = node;
                if (typeof ref === "function") ref(node);
                else if (ref) ref.current = node;
              }}
              type="text"
              role="combobox"
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              aria-autocomplete={state.inlineComplete ? "both" : "list"}
              aria-activedescendant={open && highlight ? `${listId}-${highlight.index}` : undefined}
              aria-invalid={error || undefined}
              aria-busy={state.loading || undefined}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              disabled={disabled}
              value={value}
              placeholder={placeholder}
              onChange={(e) => setValue(e.target.value)}
              // A click on the field shows its matches.
              onClick={() => {
                if (!open && !disabled) setOpen(true);
              }}
              onKeyDown={handleKeyDown}
              className={cn(autocompleteInputClass(compact), sizeClasses.field)}
              {...props}
            />
            <AutocompleteGhost inputRef={inputRef} />
          </span>
          <AutocompleteDownHint />
          <AutocompleteTrailingSpinner icon={icon} />
          {clearable && <AutocompleteClearButton />}
        </div>
      </PopoverPrimitive.Anchor>
    );
  }
);

AutocompleteInput.displayName = "AutocompleteInput";

// ---------------------------------------------------------------------------
// AutocompleteContent: the popup shell.
// ---------------------------------------------------------------------------

type ContentPrimitiveProps = React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>;

interface AutocompleteContentProps {
  className?: string;
  children: ReactNode;
  side?: ContentPrimitiveProps["side"];
  align?: ContentPrimitiveProps["align"];
  sideOffset?: number;
  /** Keeps the popup inside this element's box rather than the window's. */
  collisionBoundary?: Element | null;
  /** Space kept from the boundary's edges, in px. @default 0 */
  collisionPadding?: number;
  /** Flip to the other side when the list would run out of room. Off pins
   *  it to `side` (a list held open as an example). @default true */
  avoidCollisions?: boolean;
}

const AutocompleteContent = forwardRef<HTMLDivElement, AutocompleteContentProps>(
  ({ className, children, side = "bottom", align = "start", sideOffset = 6, collisionBoundary, collisionPadding, avoidCollisions = true }, ref) => {
    const { open } = useAutocompleteState();
    // Open with nothing in yet (a search still out): wait unseen.
    const shown = useAutocompleteShown();
    const { anchorRef } = useRadixContext();
    const shape = usePopupShape();

    // Mounts with `open`; on close it stays mounted (forceMount) until the
    // exit spring finishes. The timeout covers throttled tabs, where
    // animation callbacks can stall.
    const [mounted, setMounted] = useState(false);
    if (open && !mounted) setMounted(true);
    useEffect(() => {
      if (open) return;
      const id = setTimeout(() => setMounted(false), exitFallbackMs(spring.fast));
      return () => clearTimeout(id);
    }, [open]);

    // Interactions on the field itself are not "outside".
    const guardAnchor = (e: { target: EventTarget | null; preventDefault: () => void }) => {
      if (anchorRef.current?.contains(e.target as Node)) e.preventDefault();
    };

    if (!mounted) return null;

    return (
      <PopoverPrimitive.Portal forceMount>
        <PopoverPrimitive.Content
          ref={ref}
          asChild
          forceMount
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionBoundary={collisionBoundary}
          collisionPadding={collisionPadding}
          avoidCollisions={avoidCollisions}
          role="presentation"
          // Focus never leaves the input.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onFocusOutside={guardAnchor}
          onPointerDownOutside={guardAnchor}
          onInteractOutside={guardAnchor}
        >
          <motion.div
            className={cn("z-[var(--z-popover,60)] outline-none", popupMotionClass, !shown && "pointer-events-none")}
            initial={{ opacity: 0, y: "var(--popup-enter-y)", scaleY: 0.96 }}
            animate={shown ? { opacity: 1, y: 0, scaleY: 1 } : { opacity: 0, y: "var(--popup-enter-y)", scaleY: 0.96 }}
            transition={shown ? spring.fast : spring.fast.exit}
            onAnimationComplete={() => {
              if (!open) setMounted(false);
            }}
          >
            <Elevated
              offset={2}
              shadowLevel={3}
              className={cn(
                `flex flex-col min-w-[var(--radix-popover-trigger-width)] max-h-[min(300px,var(--radix-popover-content-available-height))] overflow-hidden ${shape.container} select-none outline-none`,
                className
              )}
            >
              {children}
            </Elevated>
          </motion.div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    );
  }
);

AutocompleteContent.displayName = "AutocompleteContent";

// ---------------------------------------------------------------------------
// AutocompleteList: one row per suggestion, under one sliding highlight.
// ---------------------------------------------------------------------------

interface AutocompleteListProps {
  className?: string;
  /** Render a row per suggestion. Omitted, each row is an AutocompleteItem
   *  with the match drawn heavier. */
  children?: (item: AutocompleteItemData, index: number) => ReactNode;
}

const AutocompleteList = forwardRef<HTMLDivElement, AutocompleteListProps>(({ className, children }, ref) => {
  const { open, visible, highlight } = useAutocompleteState();
  const { listId, setHighlight } = useRadixContext();
  const shape = usePopupShape();
  const containerRef = useRef<HTMLDivElement>(null);

  const hover = useFluidHover(containerRef, { isItemDisabled: isDisabledRow });
  const { activeStore, setActiveIndex, itemRects, handlers, registerItem, remeasure } = hover;

  useEffect(() => {
    if (!open) return;
    remeasure();
  }, [open, remeasure]);

  // Typing re-filters the rows under the highlight, and that frame must
  // snap, not glide. Armed when the visible row set changes, held until the
  // rects measured from it land (measurement runs one frame behind).
  const rowsSig = useMemo(() => visible.map(itemValue).join("\u0000"), [visible]);
  const [reflow, setReflow] = useState<{ sig: string; armedRects: ItemRect[] | null }>(() => ({
    sig: rowsSig,
    armedRects: null,
  }));
  if (reflow.sig !== rowsSig) setReflow({ sig: rowsSig, armedRects: itemRects });
  const reflowSnap = reflow.armedRects !== null;
  const reflowLanded = reflow.armedRects !== null && itemRects !== reflow.armedRects;
  useEffect(() => {
    if (!reflowLanded) return;
    const armed = reflow.armedRects;
    const frame = requestAnimationFrame(() =>
      setReflow((r) => (r.armedRects === armed ? { ...r, armedRects: null } : r))
    );
    return () => cancelAnimationFrame(frame);
  }, [reflowLanded, reflow.armedRects]);

  // A keyboard highlight drives the hover background and scrolls its row
  // into view; the input keeps focus, so the browser won't.
  useEffect(() => {
    if (!highlight) {
      setActiveIndex(null);
      return;
    }
    if (!highlight.keyboard) return;
    setActiveIndex(highlight.index);
    containerRef.current
      ?.querySelector<HTMLElement>(`[data-fluid-hover-index="${highlight.index}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlight, setActiveIndex]);

  useEffect(() => {
    if (!open) setActiveIndex(null);
  }, [open, setActiveIndex]);

  const contentCtx = useMemo(() => ({ registerItem, activeStore }), [registerItem, activeStore]);

  // No matches keeps the popup at the height the last matches gave it, so
  // the empty line sits where the rows were.
  useIsoLayoutEffect(() => {
    const list = containerRef.current;
    const surface = list?.closest<HTMLElement>('[data-slot="scroll-area"]')?.parentElement;
    if (!list || !surface) return;
    let shownHeight = 0;
    const sync = () => {
      if (list.querySelector('[role="option"]')) {
        surface.style.minHeight = "";
        shownHeight = surface.offsetHeight;
      } else if (shownHeight) {
        surface.style.minHeight = `${shownHeight}px`;
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(list, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      surface.style.minHeight = "";
    };
  }, []);

  const empty = visible.length === 0;

  return (
    <AutocompleteContentContext.Provider value={contentCtx}>
      <ScrollArea
        className={cn(popupScrollAreaClass, "[&:not(:has([role=option]))]:flex-none")}
        viewportClassName={cn(popupViewportClass, "scroll-fade")}
      >
        <div
          ref={(node: HTMLDivElement | null) => {
            (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          id={listId}
          role="listbox"
          tabIndex={-1}
          data-empty={empty || undefined}
          onMouseEnter={handlers.onMouseEnter}
          onMouseMove={handlers.onMouseMove}
          onClick={handlers.onClick}
          onMouseLeave={() => {
            handlers.onMouseLeave();
            // A pointer highlight drops with the pointer; a keyboard one
            // stays so Enter still means what the list shows.
            if (highlight && !highlight.keyboard) setHighlight(null);
          }}
          className={cn("relative flex flex-col gap-0.5 p-1 outline-none data-[empty]:p-0", className)}
        >
          {open && (
            <FluidHoverHighlight hover={hover} className={shape.bg} transition={reflowSnap ? false : undefined} />
          )}
          {visible.map((item, index) => (
            <AutocompleteItemIndexContext.Provider key={itemValue(item)} value={index}>
              {children ? children(item, index) : <AutocompleteItem value={itemValue(item)} />}
            </AutocompleteItemIndexContext.Provider>
          ))}
        </div>
      </ScrollArea>
    </AutocompleteContentContext.Provider>
  );
});

AutocompleteList.displayName = "AutocompleteList";

// ---------------------------------------------------------------------------
// AutocompleteItem
// ---------------------------------------------------------------------------

interface AutocompleteItemProps extends HTMLAttributes<HTMLDivElement> {
  /** The suggestion's value: a string item itself, or an object's `value`. */
  value: string;
  icon?: IconComponent;
  disabled?: boolean;
  /** Replaces the label (drawn with its match heavier by default). */
  children?: ReactNode;
}

const AutocompleteItem = memo(
  forwardRef<HTMLDivElement, AutocompleteItemProps>(
    ({ className, children, icon, value, disabled = false, onClick, ...props }, ref) => {
      const { visible, value: query, highlight, accept } = useAutocompleteState();
      const { listId, setHighlight, highlightRef } = useRadixContext();
      const contentCtx = useContext(AutocompleteContentContext);
      const index = useContext(AutocompleteItemIndexContext);
      const internalRef = useRef<HTMLDivElement>(null);
      const shape = usePopupShape();
      const sizeClasses = useSize();

      useRegisterFluidHoverItem(contentCtx?.registerItem, index, internalRef);
      const isActive = useFluidHoverSelect(contentCtx?.activeStore, (i) => i === index);
      const item = visible[index];
      const label = item ? itemLabel(item) : value;

      return (
        <div
          ref={(node: HTMLDivElement | null) => {
            (internalRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          id={`${listId}-${index}`}
          role="option"
          aria-selected={highlight?.index === index}
          aria-disabled={disabled || undefined}
          data-fluid-hover-index={index}
          data-value={value}
          // Keep DOM focus in the input: a press on a row must not blur it.
          onPointerDown={(e) => e.preventDefault()}
          onPointerMove={() => {
            if (disabled) return;
            const h = highlightRef.current;
            if (!h || h.index !== index || h.keyboard) setHighlight({ index, keyboard: false });
          }}
          onClick={(e) => {
            onClick?.(e);
            if (e.defaultPrevented || disabled || !item) return;
            accept(item);
          }}
          className={cn(
            autocompleteRowClass(sizeClasses, shape.item),
            isActive ? "text-foreground" : "text-muted-foreground",
            disabled && "opacity-50 pointer-events-none",
            className
          )}
          {...props}
        >
          <AutocompleteRowContent
            icon={icon}
            label={label}
            query={query}
            active={isActive}
          >
            {children}
          </AutocompleteRowContent>
        </div>
      );
    }
  )
);

AutocompleteItem.displayName = "AutocompleteItem";

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export {
  Autocomplete,
  AutocompleteInput,
  AutocompleteContent,
  AutocompleteList,
  AutocompleteItem,
  AutocompleteEmpty,
  AutocompleteStatus,
  AutocompleteMatch,
};

export type {
  AutocompleteItemData,
  AutocompleteProps,
  AutocompleteInputProps,
  AutocompleteContentProps,
  AutocompleteListProps,
  AutocompleteItemProps,
  AutocompleteEmptyProps,
  AutocompleteStatusProps,
};
