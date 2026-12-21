"use client";

import {
  createContext,
  forwardRef,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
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
// suggestion only fills it. Built on Base UI Autocomplete, which owns the
// keyboard model, the highlight and the positioning. The filtering is ours
// (autocomplete-core.tsx), so the rows that start with the query come
// first and the inline completion always finishes the top one. Nothing is
// highlighted until an arrow key asks for it, so Enter on a plain query is
// the typed text, not a guess.
//
// The rest of the best suggestion shows inline after the caret with a Tab
// cap; Tab (or ArrowRight at the end of the text) takes it.
// ---------------------------------------------------------------------------

interface AutocompleteBaseContextValue {
  anchorRef: React.RefObject<HTMLDivElement | null>;
  actionsRef: React.RefObject<{ unmount: () => void; close: () => void } | null>;
  setFocused: (focused: boolean) => void;
}

const AutocompleteBaseContext = createContext<AutocompleteBaseContextValue | null>(null);

function useBaseContext() {
  const ctx = useContext(AutocompleteBaseContext);
  if (!ctx) throw new Error("Autocomplete parts must be inside <Autocomplete>");
  return ctx;
}

interface AutocompleteContentContextValue {
  registerItem: (index: number, element: HTMLElement | null) => void;
  activeStore: FluidHoverActiveStore;
}

const AutocompleteContentContext = createContext<AutocompleteContentContextValue | null>(null);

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
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const actionsRef = useRef<{ unmount: () => void; close: () => void } | null>(null);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const value = valueProp ?? internalValue;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp ?? internalOpen;
  const [focused, setFocused] = useState(false);
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  const { visible, hiddenCount } = useMemo(
    () => filterAutocompleteItems(items, value, filter, limit),
    [items, value, filter, limit]
  );
  const safeHighlight = highlight && highlight.index < visible.length ? highlight : null;

  const commit = useCallback(
    (next: string) => {
      if (valueProp === undefined) setInternalValue(next);
      onValueChange?.(next);
    },
    [valueProp, onValueChange]
  );

  const accept = useCallback(
    (item: AutocompleteItemData) => {
      const label = itemLabel(item);
      commit(label);
      // Through the primitive, so the close holds its unmount for the exit
      // spring like any other close.
      actionsRef.current?.close();
      requestAnimationFrame(() => {
        const el = inputRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(label.length, label.length);
      });
    },
    [commit]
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
      setValue: commit,
      inputRef,
    }),
    [value, open, disabled, loading, visible, hiddenCount, safeHighlight, completion, inlineComplete, accept, commit]
  );

  const baseCtx = useMemo(() => ({ anchorRef, actionsRef, setFocused }), []);

  const root = (
    <AutocompleteStateContext.Provider value={state}>
      <AutocompleteBaseContext.Provider value={baseCtx}>
        <AutocompletePrimitive.Root
          // Already filtered and ranked: the primitive shows them as given.
          items={visible as AutocompleteItemData[]}
          filter={null}
          itemToStringValue={(item: AutocompleteItemData) => itemLabel(item)}
          value={value}
          onValueChange={(next) => commit(next)}
          open={open}
          onOpenChange={(next, details) => {
            // Hold the unmount for the exit spring; the content releases it.
            if (!next) details.preventUnmountOnClose();
            setOpen(next);
            if (!next) setHighlight(null);
          }}
          actionsRef={actionsRef}
          onItemHighlighted={(item, details) =>
            setHighlight(
              item === undefined ? null : { index: details.index, keyboard: details.reason !== "pointer" }
            )
          }
          disabled={disabled}
          // A click on a field that already holds text shows its matches.
          openOnInputClick
          // Non-modal: the page keeps scrolling and the popup tracks its field.
          modal={false}
        >
          {children}
        </AutocompletePrimitive.Root>
        {/* The field stays live under the open list. Only while the field
            is in use: a list held open without focus (an example at rest)
            leaves the page's hover alone. */}
        <PopupShield
          open={focused && open && (visible.length > 0 || (!loading && value.trim() !== ""))}
          anchor={anchorRef}
        />
      </AutocompleteBaseContext.Provider>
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
    const { inputRef } = state;
    const { anchorRef, setFocused } = useBaseContext();

    return (
      <AutocompletePrimitive.InputGroup
        ref={anchorRef}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        data-slot="autocomplete-field"
        data-disabled={state.disabled || undefined}
        data-popup-open={state.open || undefined}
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
          <AutocompletePrimitive.Input
            ref={(node: HTMLInputElement | null) => {
              inputRef.current = node;
              if (typeof ref === "function") ref(node);
              else if (ref) ref.current = node;
            }}
            placeholder={placeholder}
            aria-invalid={error || undefined}
            aria-busy={state.loading || undefined}
            autoCorrect="off"
            spellCheck={false}
            onKeyDown={(e: ReactKeyboardEvent<HTMLInputElement> & { preventBaseUIHandler?: () => void }) => {
              onKeyDown?.(e);
              if (e.defaultPrevented || state.disabled || e.nativeEvent.isComposing) return;
              if (handleCompletionKey(e, state)) e.preventBaseUIHandler?.();
            }}
            className={cn(autocompleteInputClass(compact), sizeClasses.field)}
            {...props}
          />
          <AutocompleteGhost inputRef={inputRef} />
        </span>
        <AutocompleteDownHint />
        <AutocompleteTrailingSpinner icon={icon} />
        {clearable && <AutocompleteClearButton />}
      </AutocompletePrimitive.InputGroup>
    );
  }
);

AutocompleteInput.displayName = "AutocompleteInput";

// ---------------------------------------------------------------------------
// AutocompleteContent: the popup shell.
// ---------------------------------------------------------------------------

type PositionerProps = React.ComponentProps<typeof AutocompletePrimitive.Positioner>;

interface AutocompleteContentProps {
  className?: string;
  children: ReactNode;
  side?: PositionerProps["side"];
  align?: PositionerProps["align"];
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
    const { anchorRef, actionsRef } = useBaseContext();
    const shape = usePopupShape();

    // Release Base UI's held unmount once the exit spring has played; the
    // timeout covers throttled tabs, where animation callbacks can stall.
    useEffect(() => {
      if (open) return;
      const id = setTimeout(() => actionsRef.current?.unmount(), exitFallbackMs(spring.fast));
      return () => clearTimeout(id);
    }, [open, actionsRef]);

    return (
      <AutocompletePrimitive.Portal>
        <AutocompletePrimitive.Positioner
          // The whole field is the anchor, so the list spans it edge to edge.
          anchor={anchorRef}
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionBoundary={collisionBoundary ?? undefined}
          collisionPadding={collisionPadding}
          collisionAvoidance={avoidCollisions ? undefined : { side: "none" }}
          className="z-[var(--z-popover,60)] outline-none"
        >
          <motion.div
            className={cn(popupMotionClass, !shown && "pointer-events-none")}
            initial={{ opacity: 0, y: "var(--popup-enter-y)", scaleY: 0.96 }}
            animate={shown ? { opacity: 1, y: 0, scaleY: 1 } : { opacity: 0, y: "var(--popup-enter-y)", scaleY: 0.96 }}
            transition={shown ? spring.fast : spring.fast.exit}
            onAnimationComplete={() => {
              if (!open) actionsRef.current?.unmount();
            }}
          >
            <AutocompletePrimitive.Popup
              render={<Elevated offset={2} shadowLevel={3} ref={ref} />}
              className={cn(
                `flex flex-col min-w-[var(--anchor-width)] max-h-[min(300px,var(--available-height))] overflow-hidden ${shape.container} select-none outline-none`,
                className
              )}
            >
              {children}
            </AutocompletePrimitive.Popup>
          </motion.div>
        </AutocompletePrimitive.Positioner>
      </AutocompletePrimitive.Portal>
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
  const { open, value, highlight } = useAutocompleteState();
  const shape = usePopupShape();
  const containerRef = useRef<HTMLDivElement>(null);

  const hover = useFluidHover(containerRef, { isItemDisabled: isDisabledRow });
  const { activeStore, setActiveIndex, itemRects, handlers, registerItem, remeasure } = hover;

  useEffect(() => {
    if (!open) return;
    remeasure();
  }, [open, remeasure]);

  // Typing re-filters the rows under the highlight, and that frame must
  // snap, not glide. The query is the reflow signal; the flag holds until
  // the rects measured from the new rows land (one frame behind).
  const [reflow, setReflow] = useState<{ query: string; armedRects: ItemRect[] | null }>(() => ({
    query: value,
    armedRects: null,
  }));
  if (reflow.query !== value) setReflow({ query: value, armedRects: itemRects });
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

  // A keyboard highlight drives the hover background. While the pointer is
  // over the list the pointer owns it: crossing the 2px seam between rows,
  // Base UI drops its highlight for a moment, and following that would
  // fade the fill out mid-glide.
  const pointerInside = useRef(false);
  useEffect(() => {
    if (!open) pointerInside.current = false;
  }, [open]);
  useEffect(() => {
    if (pointerInside.current && !highlight?.keyboard) return;
    if (!highlight) setActiveIndex(null);
    else if (highlight.keyboard) setActiveIndex(highlight.index);
  }, [highlight, setActiveIndex]);

  // Reset as the close begins, so the reopen doesn't spring from a stale row.
  const [overlaysOpen, setOverlaysOpen] = useState(open);
  if (overlaysOpen !== open) {
    setOverlaysOpen(open);
    if (!open) setActiveIndex(null);
  }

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

  return (
    <AutocompleteContentContext.Provider value={contentCtx}>
      <ScrollArea
        className={cn(popupScrollAreaClass, "[&:not(:has([role=option]))]:flex-none")}
        viewportClassName={cn(popupViewportClass, "scroll-fade")}
      >
        <AutocompletePrimitive.List
          ref={(node: HTMLDivElement | null) => {
            (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          onMouseEnter={() => {
            pointerInside.current = true;
            handlers.onMouseEnter();
          }}
          onMouseMove={(e: React.MouseEvent) => {
            pointerInside.current = true;
            handlers.onMouseMove(e);
          }}
          onMouseLeave={() => {
            pointerInside.current = false;
            handlers.onMouseLeave();
          }}
          onClick={handlers.onClick}
          className={cn("relative flex flex-col gap-0.5 p-1 outline-none data-[empty]:p-0", className)}
        >
          {open && (
            <FluidHoverHighlight hover={hover} className={shape.bg} transition={reflowSnap ? false : undefined} />
          )}
          {/* The highlight above is a plain child, so the rows come from an
              explicit Collection (a function child on List must be its only
              child). */}
          <AutocompletePrimitive.Collection>
            {(item: AutocompleteItemData, index: number) => (
              <AutocompleteItemIndexContext.Provider key={itemValue(item)} value={index}>
                {children ? children(item, index) : <AutocompleteItem value={itemValue(item)} />}
              </AutocompleteItemIndexContext.Provider>
            )}
          </AutocompletePrimitive.Collection>
        </AutocompletePrimitive.List>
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
    ({ className, children, icon, value, disabled = false, ...props }, ref) => {
      const { visible, value: query } = useAutocompleteState();
      const contentCtx = useContext(AutocompleteContentContext);
      const index = useContext(AutocompleteItemIndexContext);
      const internalRef = useRef<HTMLDivElement>(null);
      const shape = usePopupShape();
      const sizeClasses = useSize();

      useRegisterFluidHoverItem(contentCtx?.registerItem, index, internalRef);
      const isActive = useFluidHoverSelect(contentCtx?.activeStore, (i) => i === index);
      // Base UI matches rows to `items` by identity, so the row hands back
      // the item it was rendered from.
      const item = visible[index] ?? value;
      const label = itemLabel(item);

      return (
        <AutocompletePrimitive.Item
          value={item}
          index={index}
          disabled={disabled}
          render={
            <div
              ref={(node: HTMLDivElement | null) => {
                (internalRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
                if (typeof ref === "function") ref(node);
                else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
              }}
              data-fluid-hover-index={index}
              data-value={value}
              className={cn(
                autocompleteRowClass(sizeClasses, shape.item),
                isActive ? "text-foreground" : "text-muted-foreground",
                disabled && "opacity-50 pointer-events-none",
                className
              )}
              {...props}
            />
          }
        >
          <AutocompleteRowContent
            icon={icon}
            label={label}
            query={query}
            active={isActive}
          >
            {children}
          </AutocompleteRowContent>
        </AutocompletePrimitive.Item>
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
