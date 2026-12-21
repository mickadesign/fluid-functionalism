"use client";

import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { useIcons, type IconComponent } from "@/lib/icon-context";
import { useShape } from "@/lib/shape-context";
import { useSize } from "@/lib/size-context";
import { KeyCap } from "@/lib/key-cap";

// ---------------------------------------------------------------------------
// Autocomplete, the primitive-free half: the filtering, the inline
// completion, the row content, the field chrome and the empty and status
// lines. autocomplete.tsx wires them to the primitive.
//
// An autocomplete is free text with suggestions: the value is whatever is
// typed, and a suggestion only fills the field. A Combobox picks a value
// from its list instead.
// ---------------------------------------------------------------------------

export const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** A suggestion: a string, or `{ value, label }` where `label` is what
 *  fills the field. */
export type AutocompleteItemData = string | { value: string; label: string };

export function itemValue(item: AutocompleteItemData): string {
  return typeof item === "string" ? item : item.value;
}

export function itemLabel(item: AutocompleteItemData): string {
  return typeof item === "string" ? item : item.label;
}

/** Case-insensitive "contains" on the label. */
export function defaultAutocompleteFilter(item: AutocompleteItemData, query: string) {
  return itemLabel(item).toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

/**
 * The rows to show for a query: the matches, the ones that START with the
 * query first (so the top row is the one the inline completion finishes),
 * cut to `limit`. `filter={null}` keeps `items` as given, for lists the
 * consumer already filtered (an async search).
 */
export function filterAutocompleteItems<T extends AutocompleteItemData>(
  items: readonly T[],
  query: string,
  filter: ((item: T, query: string) => boolean) | null | undefined,
  limit: number | undefined
): { visible: T[]; hiddenCount: number } {
  let matches: T[];
  if (filter === null || query === "") {
    matches = [...items];
  } else {
    const match = filter ?? defaultAutocompleteFilter;
    const lower = query.toLocaleLowerCase();
    const starts: T[] = [];
    const rest: T[] = [];
    for (const item of items) {
      if (!match(item, query)) continue;
      (itemLabel(item).toLocaleLowerCase().startsWith(lower) ? starts : rest).push(item);
    }
    matches = [...starts, ...rest];
  }
  if (limit === undefined || matches.length <= limit) return { visible: matches, hiddenCount: 0 };
  return { visible: matches.slice(0, limit), hiddenCount: matches.length - limit };
}

/** What a suggestion would add to the typed text: the rest of its label
 *  when the label starts with the query, else null. */
export function completionRest(item: AutocompleteItemData | undefined, query: string): string | null {
  if (!item || query === "") return null;
  const label = itemLabel(item);
  if (label.length <= query.length) return null;
  if (!label.toLocaleLowerCase().startsWith(query.toLocaleLowerCase())) return null;
  return label.slice(query.length);
}

export interface Highlight {
  index: number;
  /** A keyboard highlight scrolls its row into view and survives the
   *  pointer leaving the list; a pointer one only marks Enter's target. */
  keyboard: boolean;
}

// ---------------------------------------------------------------------------
// Shared state. The root in autocomplete.tsx provides it, and every part
// reads it.
// ---------------------------------------------------------------------------

export interface AutocompleteStateValue {
  /** The typed text. */
  value: string;
  open: boolean;
  disabled: boolean;
  loading: boolean;
  /** The rows on show, after filtering and the limit. */
  visible: readonly AutocompleteItemData[];
  /** Matches the limit left out. */
  hiddenCount: number;
  highlight: Highlight | null;
  /** The suggestion Tab would accept: the row highlighted with the
   *  keyboard, or the first row, when it starts with the typed text. */
  completion: { item: AutocompleteItemData; rest: string } | null;
  inlineComplete: boolean;
  /** Fill the field with a suggestion's label and close the list. */
  accept: (item: AutocompleteItemData) => void;
  setValue: (next: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

export const AutocompleteStateContext = createContext<AutocompleteStateValue | null>(null);

export function useAutocompleteState() {
  const ctx = useContext(AutocompleteStateContext);
  if (!ctx) throw new Error("Autocomplete parts must be inside <Autocomplete>");
  return ctx;
}

/** The completion: the keyboard-highlighted row (else the first row) when
 *  its label continues the typed text. */
export function resolveCompletion(
  visible: readonly AutocompleteItemData[],
  highlight: Highlight | null,
  value: string
): AutocompleteStateValue["completion"] {
  // A pointer resting on a row doesn't change the completion; only a row
  // chosen with the keyboard does.
  const candidate = highlight?.keyboard ? visible[highlight.index] : visible[0];
  const rest = completionRest(candidate, value);
  return candidate && rest ? { item: candidate, rest } : null;
}

/**
 * Tab, or ArrowRight with the caret at the end of the text, accepts the
 * inline completion. Returns true when it handled the key. Shift+Tab and a
 * field with nothing to complete keep their usual behavior.
 */
export function handleCompletionKey(
  e: ReactKeyboardEvent<HTMLInputElement>,
  state: Pick<AutocompleteStateValue, "completion" | "inlineComplete" | "accept" | "open">
): boolean {
  if (!state.inlineComplete || !state.open || !state.completion) return false;
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return false;
  const el = e.currentTarget;
  const atEnd = el.selectionStart === el.value.length && el.selectionEnd === el.value.length;
  if (e.key === "Tab" || (e.key === "ArrowRight" && atEnd)) {
    e.preventDefault();
    state.accept(state.completion.item);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Field chrome. The frame is drawn like Input: a fixed hairline, the hover
// fill, and a neutral focus border that wins over the error tint.
// ---------------------------------------------------------------------------

export const autocompleteFieldClass = [
  "group relative flex items-center border border-border bg-transparent cursor-text",
  "transition-[background-color,border-color] duration-80",
  "hover:bg-hover focus-within:border-foreground/40 focus-within:hover:bg-transparent",
  "data-[disabled]:opacity-50 data-[disabled]:pointer-events-none",
];

/** Error tint; focus still wins, so the value can be fixed in peace. */
export const autocompleteInvalidClass =
  "border-destructive/50 focus-within:border-foreground/40";

export const autocompleteInputClass = (compact: boolean) =>
  cn(
    "w-full min-w-0 rounded-none bg-transparent text-foreground placeholder:text-muted-foreground outline-none font-[inherit]",
    // The caret is as tall as the line box (Chrome, Safari); the ladder's
    // leading keeps it in proportion to the field.
    compact ? "leading-5" : "leading-6"
  );

const fieldButtonRadius = { pill: "rounded-full", rounded: "", sharp: "rounded-[1px]" };

/** The leading icon: muted at rest, full contrast and a heavier stroke while
 *  the field has focus. While `loading`, a spinner takes its place after a
 *  beat (fast answers never flash it). With no icon, the spinner sits at the
 *  end of the field instead, so the text never moves. */
export function AutocompleteFieldIcon({ icon: Icon }: { icon?: IconComponent }) {
  const sizeClasses = useSize();
  const { loading } = useAutocompleteState();
  if (!Icon) return null;
  return (
    <span className="grid shrink-0 place-items-center [&>*]:[grid-area:1/1]">
      <Icon
        size={sizeClasses.icon}
        strokeWidth={1.5}
        aria-hidden
        className={cn(
          "text-muted-foreground transition-[color,stroke-width,opacity] duration-80 group-focus-within:text-foreground group-focus-within:stroke-[2]",
          loading && "opacity-0 delay-150"
        )}
      />
      <AutocompleteSpinner />
    </span>
  );
}

/** The spinner on its own, at the end of a field with no leading icon. It
 *  only takes room once a search has run past the beat. */
export function AutocompleteTrailingSpinner({ icon }: { icon?: IconComponent }) {
  const { loading } = useAutocompleteState();
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const id = setTimeout(() => setLate(true), 150);
    return () => {
      clearTimeout(id);
      setLate(false);
    };
  }, [loading]);
  if (icon || !loading || !late) return null;
  return (
    <span className="grid shrink-0 place-items-center">
      <AutocompleteSpinner />
    </span>
  );
}

/** A muted ↓ at the field's end while the list is on show and nothing in
 *  it is highlighted: the keyboard path into the list. Its slot is kept
 *  while hidden, so the field never changes width as the list comes and
 *  goes. */
export function AutocompleteDownHint() {
  const icons = useIcons();
  const ArrowDownIcon = icons["arrow-down"];
  const sizeClasses = useSize();
  const compact = sizeClasses.variant === "compact";
  const { visible, highlight } = useAutocompleteState();
  const shown = useAutocompleteShown();
  const on = shown && visible.length > 0 && highlight == null;
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center", compact ? "size-3.5" : "size-4")}>
      <ArrowDownIcon
        size={compact ? 12 : 13}
        className={cn("text-muted-foreground transition-opacity duration-80", on ? "opacity-100" : "opacity-0")}
      />
    </span>
  );
}

function AutocompleteSpinner() {
  const icons = useIcons();
  const Loader = icons.loader;
  const sizeClasses = useSize();
  const { loading } = useAutocompleteState();
  return (
    <Loader
      size={sizeClasses.icon}
      strokeWidth={1.5}
      aria-hidden
      className={cn(
        "text-muted-foreground transition-opacity duration-80 motion-safe:animate-spin",
        loading ? "opacity-100 delay-150" : "opacity-0"
      )}
    />
  );
}

/** Whether the popup has anything to draw: while a search is out and no
 *  rows are in yet (or the field is empty with nothing to suggest), the
 *  list waits closed rather than open on a bare "Searching…". A popup already on show stays (its last answer, even "No
 *  results", holds until the next lands), so typing on never blinks it. */
export function useAutocompleteShown() {
  const { open, loading, visible, value } = useAutocompleteState();
  // Rows, or a finished search that found nothing (the empty line).
  const hasContent = visible.length > 0 || (!loading && value.trim() !== "");
  return useHeld(open && hasContent, open && loading);
}

/** `value`, or true while `hold` and it was true a render ago. */
function useHeld(value: boolean, hold: boolean) {
  const [prev, setPrev] = useState(value);
  const next = value || (hold && prev);
  if (next !== prev) setPrev(next);
  return next;
}

/** The clear ✕. Hidden (not removed) while the field is empty, so the field
 *  never changes width. */
export function AutocompleteClearButton() {
  const icons = useIcons();
  const XIcon = icons.x;
  const shape = useShape();
  const sizeClasses = useSize();
  const compact = sizeClasses.variant === "compact";
  const { value, disabled, setValue, inputRef } = useAutocompleteState();
  return (
    <button
      type="button"
      aria-label="Clear"
      disabled={disabled}
      hidden={value === ""}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        setValue("");
        inputRef.current?.focus();
      }}
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none",
        "transition-[color,background-color] duration-80 hover:bg-hover hover:text-foreground active:bg-active",
        "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] disabled:pointer-events-none",
        "[&[hidden]]:invisible [&[hidden]]:flex",
        // The target grows to the field's full height.
        "before:absolute before:-inset-x-0.5",
        compact ? "size-5 before:-inset-y-1" : "size-6 before:-inset-y-1.5",
        fieldButtonRadius[shape.variant]
      )}
    >
      <XIcon size={sizeClasses.icon} strokeWidth={1.5} />
    </button>
  );
}

/**
 * The inline completion: the rest of the suggestion, muted, right after the
 * typed text, then a Tab cap. A real overlay rather than the input's own
 * text, so the field's value stays exactly what was typed until Tab. Its
 * typography mirrors the input's, and the typed part is drawn invisibly to
 * push the rest to where the caret is. When the text no longer fits (the
 * input has scrolled), the overlay steps aside instead of drawing in the
 * wrong place.
 */
export function AutocompleteGhost({
  inputRef,
  className,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  className?: string;
}) {
  const { value, completion, inlineComplete, open } = useAutocompleteState();
  const sizeClasses = useSize();
  const compact = sizeClasses.variant === "compact";
  const overlayRef = useRef<HTMLSpanElement>(null);
  const [fits, setFits] = useState(true);
  const rest = inlineComplete && open && completion ? completion.rest : null;

  useIsoLayoutEffect(() => {
    const input = inputRef.current;
    const overlay = overlayRef.current;
    if (!rest || !input || !overlay) return;
    const check = () =>
      setFits(input.scrollWidth <= input.clientWidth + 1 && overlay.scrollWidth <= overlay.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(input);
    return () => ro.disconnect();
  }, [rest, value, inputRef]);

  if (!rest) return null;
  return (
    <span
      ref={overlayRef}
      aria-hidden
      data-slot="autocomplete-ghost"
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre",
        sizeClasses.field,
        compact ? "leading-5" : "leading-6",
        !fits && "invisible",
        className
      )}
      style={{ fontVariationSettings: fontWeights.normal }}
    >
      <span className="invisible">{value}</span>
      <span className="text-muted-foreground">{rest}</span>
      <KeyCap className="ml-1.5 -translate-y-px">Tab</KeyCap>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

/**
 * A label with the typed text drawn heavier where it matches. Weight, not
 * color: the row's color already says highlighted or not, and the semibold
 * token pairs its weight with an optical size that holds the width.
 */
export function AutocompleteMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const at = q === "" ? -1 : text.toLocaleLowerCase().indexOf(q.toLocaleLowerCase());
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="text-foreground" style={{ fontVariationSettings: fontWeights.semibold }}>
        {text.slice(at, at + q.length)}
      </span>
      {text.slice(at + q.length)}
    </>
  );
}

/** The row's insides: optional icon, label (the item's with its match drawn
 *  heavier, unless children replace it), and one key slot that shows ↵ on
 *  the highlighted row. */
export function AutocompleteRowContent({
  icon: Icon,
  label,
  query,
  active,
  children,
}: {
  icon?: IconComponent;
  label: string;
  query: string;
  active: boolean;
  children?: ReactNode;
}) {
  const icons = useIcons();
  const EnterIcon = icons["corner-down-left"];
  const sizeClasses = useSize();
  const compact = sizeClasses.variant === "compact";
  const hintSize = compact ? 12 : 13;
  return (
    <>
      {Icon && (
        <Icon
          size={sizeClasses.icon}
          strokeWidth={active ? 2 : 1.5}
          className="shrink-0 transition-[color,stroke-width] duration-80"
        />
      )}
      {/* py-1/-my-1 keeps truncate's overflow:hidden from clipping
          ascenders and descenders outside the trimmed box. */}
      <span
        className="min-w-0 flex-1 truncate [text-box:trim-both_cap_alphabetic] py-1 -my-1"
        style={{ fontVariationSettings: fontWeights.normal }}
      >
        {children ?? <AutocompleteMatch text={label} query={query} />}
      </span>
      {/* One fixed slot, so the hint never changes the row's width. */}
      <span aria-hidden className={cn("flex shrink-0 items-center justify-center", compact ? "size-3.5" : "size-4")}>
        <EnterIcon
          size={hintSize}
          className={cn("transition-opacity duration-80", active ? "opacity-100" : "opacity-0")}
        />
      </span>
    </>
  );
}

/** Row classes: fixed height so the trimmed label
 *  doesn't shrink it, shrink-0 inside the max-height column. */
export const autocompleteRowClass = (sizeClasses: ReturnType<typeof useSize>, itemShape: string) =>
  cn(
    `relative z-10 flex ${sizeClasses.control} shrink-0 items-center ${sizeClasses.gap} ${itemShape} ${sizeClasses.itemPx} ${sizeClasses.text} cursor-pointer outline-none select-none`,
    "transition-[color] duration-80"
  );

// ---------------------------------------------------------------------------
// Empty and status lines
// ---------------------------------------------------------------------------

export type AutocompleteEmptyProps = HTMLAttributes<HTMLDivElement>;

/** Shown in place of the rows when nothing matches (and nothing is loading).
 *  Always mounted as a live region; the text only renders while empty. */
export const AutocompleteEmpty = forwardRef<HTMLDivElement, AutocompleteEmptyProps>(
  ({ className, children, ...props }, ref) => {
    const { visible, loading, value } = useAutocompleteState();
    const sizeClasses = useSize();
    const empty = visible.length === 0 && value.trim() !== "";
    // An answer of nothing stays while the next search is out.
    const show = useHeld(empty && !loading, empty && loading);
    return (
      <div
        ref={ref}
        role="status"
        aria-live="polite"
        data-slot="autocomplete-empty"
        className={cn(
          "my-auto px-3 text-center text-muted-foreground [&:not(:empty)]:py-6",
          sizeClasses.text,
          className
        )}
        {...props}
      >
        {show ? children : null}
      </div>
    );
  }
);
AutocompleteEmpty.displayName = "AutocompleteEmpty";

export interface AutocompleteStatusProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** A line shown while `loading` with rows already on show. Off by
   *  default: the field's spinner already says it. */
  loadingLabel?: ReactNode;
  /** The line under a list cut by `limit`. @default (n) => `${n} more` */
  moreLabel?: (hiddenCount: number) => ReactNode;
  /** Replaces both defaults. */
  children?: ReactNode;
}

/** A quiet line under the rows: "N more" when `limit` cut the list (or
 *  `loadingLabel` while loading, when given). Renders nothing otherwise. */
export const AutocompleteStatus = forwardRef<HTMLDivElement, AutocompleteStatusProps>(
  (
    {
      className,
      loadingLabel,
      moreLabel = (n) => `${n} more`,
      children,
      ...props
    },
    ref
  ) => {
    const { loading, hiddenCount } = useAutocompleteState();
    const icons = useIcons();
    const Loader = icons.loader;
    const sizeClasses = useSize();
    const compact = sizeClasses.variant === "compact";
    const content =
      children ?? (loading && loadingLabel != null ? loadingLabel : hiddenCount > 0 ? moreLabel(hiddenCount) : null);
    return (
      <div
        ref={ref}
        role="status"
        aria-live="polite"
        data-slot="autocomplete-status"
        className={cn(
          "flex shrink-0 items-center gap-2 text-muted-foreground [&:empty]:hidden",
          "text-[length:var(--fs-caption,12px)] leading-[var(--lh-caption,16px)]",
          compact ? "px-3 pb-2 pt-1" : "px-3.5 pb-2.5 pt-1",
          className
        )}
        {...props}
      >
        {content !== null && loading && loadingLabel != null && children == null && (
          <Loader size={12} aria-hidden className="shrink-0 animate-spin motion-reduce:animate-none" />
        )}
        {content}
      </div>
    );
  }
);
AutocompleteStatus.displayName = "AutocompleteStatus";
