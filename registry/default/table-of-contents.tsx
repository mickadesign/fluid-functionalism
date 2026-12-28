"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  memo,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionStyle,
  type MotionValue,
  type Transition,
} from "motion/react";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { spring } from "@/lib/springs";
import { usePopupShape } from "@/lib/shape-context";
import { useSize } from "@/lib/size-context";
import { Elevated } from "@/lib/elevated";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { Tooltip } from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// The sections of a page as a rail of short bars in its margin, one per
// heading, shorter for each level down, with the section being read drawn
// darker at its own length, so the rail's outline never changes shape. A
// mouse resting on the rail (or keyboard focus landing in it) opens it into
// the list of headings, each a link.
//
//   <TableOfContents items={[{ id: "install", label: "Install" }]} />
//
// The bars and the labels are the same links: a bar is a link drawn small,
// so a screen reader and the Tab key reach every section whether the rail
// is open or not, and nothing mounts or unmounts on hover.
//
// The list is the rail, magnified: closed, it is drawn at the scale that
// puts its rows a bar apart, each on its bar's line. Opening scales it up
// as one thing, card, rows and text together, around the row under the
// pointer, so what was pointed at is what a click hits. No row grows on
// its own. The open list sits on the menus' surface, 2 levels above the
// page with their hairline and shadow, so text behind it never runs
// through a label.
//
// Opening is 1 value, 0 to 1, on spring.moderate, that every part reads its
// scale and place from. The list is whole by its first 30%, while still
// close to the rail's size, and the bars are gone well ahead of that, on
// their own lines, so none is left inside a list that reads. A pointer that
// turns back mid-way starts from the frame it is on.
//
// The mark is one thing that glides along the rail, not a state each bar
// switches. Its head runs to the current section on spring.fast; its tail
// follows where the head was last drawn, and every bar between the two is
// drawn marked. A slow scroll hands the mark from a bar to the next; a fast
// one stretches it over the bars it crosses, so each is drawn marked at
// least once, even across a stalled frame. Bars read the mark from shared
// motion values, so it moves in the frame the scroll did, ahead of any
// React render.
//
// A page with more headings than its view has room for keeps a rail the
// height of the view: a window on the bars that follows the current section
// and fades at an edge with more past it. Its list scrolls the same way,
// under the library's scroll fade.
// ---------------------------------------------------------------------------

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface TableOfContentsItem {
  /** The heading's id: the link points at `#id`, and the scroll spy reads
   *  the element that carries it. */
  id: string;
  /** The heading's text. A string that gets cut short shows whole in a
   *  tooltip. */
  label: ReactNode;
  /** 1 for a section, 2 and 3 for what sits under it: a shorter bar and an
   *  indented label. @default 1 */
  level?: 1 | 2 | 3;
}

/** Per step of the size ladder: a row's height, the distance between two
 *  bars, a row's side padding and the indent of a level. */
const GEOMETRY = {
  default: { row: 28, pitch: 10, inset: 8, indent: 12 },
  compact: { row: 24, pitch: 8, inset: 6, indent: 10 },
} as const;
type Geometry = (typeof GEOMETRY)[keyof typeof GEOMETRY];

/** Rows of one fluid hover scope sit 2px apart. */
const ROW_GAP = 2;
/** The padding of the list, and of the card around it. */
const PANEL_PAD = 4;
const BAR_WIDTH = { 1: 16, 2: 12, 3: 6 } as const;
/** How dark a bar is drawn, of the current section's. */
const BAR_TONE = 0.25;
/** Where the mark waits while no section is current: off the rail. */
const MARK_OFF = -2;
/** The mark's tail closes on its head by 1/e in this long: within 2% of it
 *  over spring.moderate's length, the tier a bar let go on. */
const TRAIL = (spring.moderate.duration * 1000) / 4;
/** A frame counts for this long at most, so a tail that waited out a stall
 *  still takes frames to close. */
const TRAIL_FRAME = 32;
/** The rail is as wide as its longest bar. */
const RAIL_WIDTH = BAR_WIDTH[1];
/** Space kept between the open list and the edges of the view. */
const EDGE = 8;
/** Space a rail cut to its view keeps from the view's top and bottom: the
 *  24px it is placed from the side (`left-6`), so it sits in the margin with
 *  as much room above and below as beside it. */
const RAIL_EDGE = 24;
/** A rail cut to its view still shows this many bars. */
const RAIL_MIN_BARS = 4;
/** How much of a cut rail's edge the bars fade over. */
const FADE = 32;
/** A mouse rests this long on the rail before it opens, so a pointer that
 *  only crosses the margin opens nothing. Dropdown's hover delays. */
const OPEN_DELAY = 100;
const CLOSE_DELAY = 150;
/** With no scroll event for this long, a scroll a click started is over.
 *  Where the browser reports the end itself (`scrollend`), the wait is only
 *  the net under it: frames stall in a background tab. */
const SCROLL_SETTLE = 150;
const SCROLL_SETTLE_NET = 1000;
/** Where a heading lands below the top edge on a click, when it sets no
 *  scroll-margin-top of its own. */
const LANDING = 24;

/** The share of the opening by which the list is whole and the bars gone.
 *  It is still close to the rail's size then, so no bar shows inside a list
 *  that reads. */
const SHOWN_BY = 0.3;
/** The bars are gone once the list is this much there: well ahead of it, so
 *  none is left inside a list that reads. */
const BARS_UNTIL = 0.4;
// With reduced motion nothing scales: the bars and the list trade places as
// a fade, over the tier's own lengths.
const fadeIn: Transition = { type: "tween", duration: spring.moderate.duration, ease: "easeOut" };
const fadeOut: Transition = { type: "tween", ...spring.moderate.exit };

/** Where row `index` has its middle in the open list, from the list's top. */
function rowCenter(index: number, geometry: Geometry) {
  return PANEL_PAD + index * (geometry.row + ROW_GAP) + geometry.row / 2;
}

/** How far row `index` is moved, from its place in the open list, to sit on
 *  its bar's line in the closed rail. */
function restOffset(index: number, geometry: Geometry) {
  return index * geometry.pitch + geometry.pitch / 2 - rowCenter(index, geometry);
}

/** How visible the bar centered `at` px down a cut rail is: 1, falling to 0
 *  across the fade at an edge the rail has more bars past. */
function railFade(at: number, height: number, scroll: number, hidden: number) {
  let shown = 1;
  if (scroll > 0) shown = Math.min(shown, at / FADE);
  if (scroll < hidden) shown = Math.min(shown, (height - at) / FADE);
  return Math.min(Math.max(shown, 0), 1);
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** How far `value` is from `from` to `to`, 0 to 1. */
const ramp = (value: number, from: number, to: number) => clamp((value - from) / (to - from), 0, 1);

/** How much of the mark bar `index` carries. The mark runs from its tail to
 *  its head: whole on the bars between them, gone 1 bar past either end. */
function markAt(index: number, head: number, tail: number) {
  const away = Math.max(Math.min(head, tail) - index, index - Math.max(head, tail), 0);
  return away < 1 ? 1 - away : 0;
}

/** How far a cut rail is scrolled to hold the bar at `at` at its middle, in
 *  whole px: bars stay sharp. */
function railScrollAt(at: number, pitch: number, height: number, hidden: number) {
  return hidden > 0 ? Math.round(clamp((at + 0.5) * pitch - height / 2, 0, hidden)) : 0;
}

/** What a row reads to place itself and draw its bar. Motion values, shared
 *  by every row: a scroll moves the mark without a render. */
interface Rail {
  /** The mark's two ends, as places in the list: 2 is the third bar. */
  head: MotionValue<number>;
  tail: MotionValue<number>;
  /** How open the list is: 0 drawn on the rail, 1 at its own size. */
  spread: MotionValue<number>;
  /** The scale the list is drawn at: the rail's, up to 1. */
  zoom: MotionValue<number>;
  /** How much of the list shows, 0 to 1. The bars show the rest. */
  shown: MotionValue<number>;
  /** How far the list is scrolled, for the opening or closing under way. */
  anchor: MotionValue<number>;
  /** Where the open list sits against the rail, from the rail's top. */
  y: number;
  /** The height the open list is cut to, 0 when it shows whole. */
  view: number;
  /** The rail's drawn height, and the height of bars it cannot show. */
  height: number;
  hidden: number;
}

function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (typeof target === "function") target(node);
  else if (target) (target as RefObject<T | null>).current = node;
}

/** Where a heading lands below the top edge on a click, in layout px: its
 *  own scroll-margin-top, the line the browser's hash links and find use
 *  too (a sticky header's height plus some air), or LANDING without one.
 *  A section counts as the current one from the moment its heading
 *  reaches that line. */
function landingOf(heading: Element) {
  const margin = parseFloat(window.getComputedStyle(heading).scrollMarginTop);
  return margin > 0 ? margin : LANDING;
}

/** Hands focus to a heading, as the browser's own fragment navigation does,
 *  so the next Tab goes on from the section. A heading that takes no focus
 *  gets tabindex -1 for as long as it holds it. In text being edited the
 *  heading is no stop of its own (and a tabindex is the editor's to undo):
 *  the caret goes to its start instead, as an editor's outline does. The
 *  scroll under way stays the one that moves the page. */
function focusHeading(heading: HTMLElement) {
  if (heading.isContentEditable) {
    let host = heading;
    while (host.parentElement?.isContentEditable) host = host.parentElement;
    host.focus({ preventScroll: true });
    window.getSelection()?.collapse(heading, 0);
    return;
  }
  if (!heading.hasAttribute("tabindex")) {
    heading.setAttribute("tabindex", "-1");
    heading.addEventListener("blur", () => heading.removeAttribute("tabindex"), { once: true });
  }
  // Focus moves for the next Tab, not to be pointed at: no ring round a
  // heading, where browsers honor the option (TypeScript's DOM types lag).
  const options: FocusOptions & { focusVisible?: boolean } = {
    preventScroll: true,
    focusVisible: false,
  };
  heading.focus(options);
}

/** What scrolls `element` into view: its nearest ancestor that scrolls on
 *  the y axis and holds more than it shows, or null for the window. The
 *  rail finds it from its first heading, keeps it, and looks again when the
 *  content, that element or the window resizes (subscribeView), so a pane
 *  that starts to scroll as its content grows is picked up without a prop
 *  to pass. */
function scrollerOf(element: Element | null): HTMLElement | null {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    if (node === document.body || node === document.documentElement) return null;
    const { overflowY } = window.getComputedStyle(node);
    const scrolls = overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay";
    if (scrolls && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return null;
}

/** How much larger an element is drawn than it is laid out: 1, unless an
 *  ancestor scales it. Rects are read in drawn px and transforms are set in
 *  layout px, so every distance crosses through this. */
function drawnScale(element: HTMLElement) {
  return element.offsetHeight ? element.getBoundingClientRect().height / element.offsetHeight : 1;
}

/** Whether focus got there from the keyboard. Browsers without the selector
 *  count every focus. */
function isFocusVisible(element: Element) {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}

// ─── Headings ────────────────────────────────────────────────────────────────

/**
 * The headings inside `container` as items, kept in step with its content:
 * for a page whose sections are not known ahead (rendered Markdown). Only
 * headings with an id and some text are listed, and levels count from the
 * highest one found, so a page of h2 and h3 reads as levels 1 and 2.
 */
function useHeadings(
  container: RefObject<HTMLElement | null>,
  selector = "h2, h3"
): TableOfContentsItem[] {
  const [items, setItems] = useState<TableOfContentsItem[]>([]);
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const depth = (element: Element) => {
      const match = /^H([1-6])$/.exec(element.tagName);
      return match ? Number(match[1]) : 1;
    };
    const read = () => {
      // A heading with no text has nothing to show as a link, and a repeated
      // id can only lead to its first heading.
      const seen = new Set<string>();
      const found = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((element) => {
        if (!element.id || seen.has(element.id) || !element.textContent?.trim()) return false;
        seen.add(element.id);
        return true;
      });
      const top = Math.min(...found.map(depth));
      const next = found.map((element) => ({
        id: element.id,
        label: element.textContent?.trim() ?? "",
        level: Math.min(3, depth(element) - top + 1) as 1 | 2 | 3,
      }));
      setItems((previous) =>
        previous.length === next.length &&
        previous.every(
          (item, i) =>
            item.id === next[i].id && item.label === next[i].label && item.level === next[i].level
        )
          ? previous
          : next
      );
    };
    const frame = requestAnimationFrame(read);
    const observer = new MutationObserver(read);
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ["id"],
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [container, selector]);
  return items;
}

// ─── Row ─────────────────────────────────────────────────────────────────────

interface RowProps {
  item: TableOfContentsItem;
  index: number;
  active: boolean;
  open: boolean;
  side: "left" | "right";
  geometry: Geometry;
  rail: Rail;
  registerItem: (index: number, element: HTMLElement | null) => void;
  onNavigate: (event: ReactMouseEvent<HTMLAnchorElement>, id: string) => void;
}

const Row = memo(function Row({
  item,
  index,
  active,
  open,
  side,
  geometry,
  rail,
  registerItem,
  onNavigate,
}: RowProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  useRegisterFluidHoverItem(registerItem, index, linkRef);
  const shape = usePopupShape();
  const sizeClasses = useSize();
  const level = item.level ?? 1;

  // Closed, the row sits on its bar's line; open, in its place in the list.
  const rest = restOffset(index, geometry);
  const y = useTransform(() => (1 - rail.spread.get()) * rest);
  // The bar keeps to its line while its row leaves for the list: it is moved
  // back by as much as the row has travelled.
  const barY = useTransform(() => {
    const scroll = railScrollAt(rail.head.get(), geometry.pitch, rail.height, rail.hidden);
    return rail.spread.get() * (rest + rail.anchor.get() - scroll - rail.y);
  });
  // Bars leave ahead of the list arriving. Closed, a bar is under 1 at the
  // edge of a cut rail, where more bars wait past it.
  const barOpacity = useTransform(() => {
    const shown = 1 - ramp(rail.shown.get(), 0, BARS_UNTIL);
    const scroll = railScrollAt(rail.head.get(), geometry.pitch, rail.height, rail.hidden);
    if (rail.hidden <= 0) return shown;
    const at = (index + 0.5) * geometry.pitch - scroll;
    return shown * railFade(at, rail.height, scroll, rail.hidden);
  });
  const barTone = useTransform(() => {
    const mark = markAt(index, rail.head.get(), rail.tail.get());
    return `${Math.round((BAR_TONE + (1 - BAR_TONE) * mark) * 100)}%`;
  });
  // Text never shows past the card. A list cut to its view is cropped by
  // its scroller only at full size, so while it scales each label is cut
  // to the view itself. Scale keeps proportions: a label's place against
  // the view's edges is the one it has in the open list.
  const labelClip = useTransform(() => {
    if (!rail.view || rail.spread.get() >= 1) return "none";
    const top = rowCenter(index, geometry) - rail.anchor.get();
    const bottom = rail.view - top;
    const half = geometry.row / 2;
    if (top >= half && bottom >= half) return "none";
    if (top <= -half || bottom <= -half) return "inset(50% 0 50% 0)";
    return `inset(max(0px, calc(50% - ${top}px)) 0 max(0px, calc(50% - ${bottom}px)) 0)`;
  });

  // Whether the label is cut short, read as the pointer or keyboard focus
  // arrives: cheap, and current at the moment the tooltip could show.
  const [cut, setCut] = useState(false);
  const check = (link: HTMLElement) => {
    const text = link.querySelector<HTMLElement>("[data-slot=table-of-contents-text]");
    setCut(!!text && text.scrollWidth > text.clientWidth + 0.5);
  };

  const link = (
    <motion.a
      ref={linkRef}
      href={`#${item.id}`}
      data-slot="table-of-contents-link"
      data-toc-index={index}
      aria-current={active ? "location" : undefined}
      className={cn(
        "relative flex min-w-0 cursor-pointer items-center whitespace-nowrap outline-none",
        sizeClasses.segmentItem,
        sizeClasses.itemPx,
        shape.item,
        "text-muted-foreground transition-colors duration-80",
        "data-[fluid-hover-active]:text-foreground aria-[current]:text-foreground",
        // As in the library's menus, the highlight is the focus indicator
        // of an open row: no ring. Closed, the row's box is still the
        // label's, which is not drawn: the bar takes the focus color.
        "focus-visible:text-foreground"
      )}
      style={{ y }}
      onClick={(event) => onNavigate(event, item.id)}
      onPointerEnter={(event) => check(event.currentTarget)}
      onFocus={(event) => check(event.currentTarget)}
    >
      <motion.span
        aria-hidden="true"
        data-slot="table-of-contents-bar"
        className={cn(
          "pointer-events-none absolute top-1/2 -mt-px h-0.5 rounded-full",
          // No color transition: the mark sets the tone frame by frame.
          "bg-foreground/[var(--toc-tone,25%)]",
          "[a:focus-visible>&]:bg-[color:var(--focus-ring,#6B97FF)]"
        )}
        style={
          {
            width: BAR_WIDTH[level],
            [side]: geometry.inset,
            y: barY,
            opacity: barOpacity,
            "--toc-tone": barTone,
          } as MotionStyle
        }
      />
      <motion.span
        data-slot="table-of-contents-label"
        // The text scales with the list, from the edge its bar starts on.
        // Labels read from the left on either side: only the bars and the
        // way the list opens follow the rail.
        className={cn("grid min-w-0 flex-1", side === "left" ? "origin-left" : "origin-right")}
        style={{
          paddingLeft: (level - 1) * geometry.indent,
          opacity: rail.shown,
          clipPath: labelClip,
          scale: rail.zoom,
        }}
      >
        <span
          data-slot="table-of-contents-text"
          className="col-start-1 row-start-1 truncate transition-[font-variation-settings] duration-80"
          style={{
            fontVariationSettings: active ? fontWeights.semibold : fontWeights.normal,
          }}
        >
          {item.label}
        </span>
        {/* Holds the width of the heavier weight, so the row never moves
            when its section becomes the current one. */}
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 truncate"
          style={{ fontVariationSettings: fontWeights.semibold }}
        >
          {item.label}
        </span>
      </motion.span>
    </motion.a>
  );

  return (
    <li className="min-w-0">
      {typeof item.label === "string" ? (
        <Tooltip
          content={item.label}
          side={side === "left" ? "right" : "left"}
          hoverable={false}
          forceOpen={cut && open ? undefined : false}
        >
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </li>
  );
});

// ─── TableOfContents ─────────────────────────────────────────────────────────

interface TableOfContentsProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** The sections, in page order. */
  items: readonly TableOfContentsItem[];
  /** The margin the rail sits in. Bars line up on that edge and the list
   *  opens toward the text; labels stay left-aligned. @default "left" */
  side?: "left" | "right";
  /** The current section, when you track it yourself. Omitted, the
   *  component follows the scroll. `null` marks none. */
  activeId?: string | null;
  /** Called when the current section changes: the scroll reached another
   *  one, or a link was clicked. */
  onActiveChange?: (id: string | null) => void;
}

type TableOfContentsBodyProps = TableOfContentsProps & {
  navRef: Ref<HTMLElement> | undefined;
};

function TableOfContentsBody({
  items,
  side = "left",
  activeId: activeProp,
  onActiveChange,
  className,
  style,
  navRef: forwardedRef,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onClick,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: TableOfContentsBodyProps) {
  const sizeClasses = useSize();
  const geometry = GEOMETRY[sizeClasses.variant];
  const shape = usePopupShape();
  const reduceMotion = useReducedMotion() ?? false;

  const count = items.length;
  const barsHeight = count * geometry.pitch;
  const panelHeight = 2 * PANEL_PAD + count * geometry.row + Math.max(0, count - 1) * ROW_GAP;

  // ── A rail taller than its view ──────────────────────────────────────────
  // The view is what scrolls the headings: an element, or the window. Read
  // from the page itself: a state would paint the uncut rail once before it
  // knew.
  const firstId = items[0]?.id ?? "";
  // What scrolls the headings, kept for the heading it was found from: the
  // view is read on every render and the spy on every scroll frame, so the
  // ancestors are walked again only when something may have changed it.
  const scrollerCache = useRef<{ id: string; element: HTMLElement | null } | null>(null);
  const scrollerFor = useCallback((id: string) => {
    const heading = document.getElementById(id);
    if (!heading) return null;
    if (scrollerCache.current?.id !== id) {
      scrollerCache.current = { id, element: scrollerOf(heading) };
    }
    return scrollerCache.current.element;
  }, []);
  const subscribeView = useCallback(
    (onChange: () => void) => {
      let watched: HTMLElement | null = null;
      // Looked up again whenever the content, the element that scrolls it
      // or the window resizes: a pane that starts to scroll as its content
      // grows is found then, and watched from there on.
      const refresh = () => {
        scrollerCache.current = null;
        const next = scrollerFor(firstId);
        if (next !== watched) {
          if (watched) observer?.unobserve(watched);
          if (next) observer?.observe(next);
          watched = next;
        }
        onChange();
      };
      const observer =
        typeof ResizeObserver !== "undefined" ? new ResizeObserver(refresh) : null;
      const content = document.getElementById(firstId)?.parentElement;
      if (content) observer?.observe(content);
      refresh();
      window.addEventListener("resize", refresh);
      return () => {
        observer?.disconnect();
        window.removeEventListener("resize", refresh);
      };
    },
    [firstId, scrollerFor]
  );
  const readView = useCallback(
    () => scrollerFor(firstId)?.clientHeight ?? window.innerHeight,
    [firstId, scrollerFor]
  );
  const viewHeight = useSyncExternalStore(subscribeView, readView, () => 0);
  // The rail's drawn height: its bars', or the view's less a margin.
  const railHeight =
    viewHeight > 0
      ? Math.min(
          barsHeight,
          Math.max(viewHeight - 2 * RAIL_EDGE, RAIL_MIN_BARS * geometry.pitch)
        )
      : barsHeight;
  /** The height of bars the cut rail cannot show at once. */
  const railHidden = barsHeight - railHeight;

  // ── Current section ──────────────────────────────────────────────────────

  const controlled = activeProp !== undefined;
  const [spied, setSpied] = useState<string | null>(items[0]?.id ?? null);
  const activeId = controlled ? activeProp : spied;
  const activeIndex = items.findIndex((item) => item.id === activeId);

  // The mark glides to the current section's bar. The spring keeps its
  // speed when the aim moves mid-flight, so a long scroll is one run.
  // Nothing to glide from, or to: it is put there.
  const head = useMotionValue(activeIndex < 0 ? MARK_OFF : activeIndex);
  const tail = useMotionValue(activeIndex < 0 ? MARK_OFF : activeIndex);
  const aimed = useRef(activeIndex);
  // The tail closes on where the head stood the frame before, never on
  // where it stands: what the head crossed since is still inside the mark
  // when that frame is drawn, however long the frame took.
  const trail = useRef({ frame: 0, seen: 0, time: 0 });
  const follow = useCallback(() => {
    const state = trail.current;
    if (state.frame) return;
    state.seen = head.get();
    state.time = performance.now();
    const step = (now: number) => {
      const reach = state.seen;
      const from = tail.get();
      const elapsed = Math.min(Math.max(now - state.time, 0), TRAIL_FRAME);
      state.seen = head.get();
      state.time = now;
      if (!head.isAnimating() && Math.abs(state.seen - from) < 0.01) {
        tail.set(state.seen);
        state.frame = 0;
        return;
      }
      tail.set(from + (reach - from) * (1 - Math.exp(-elapsed / TRAIL)));
      state.frame = requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
  }, [head, tail]);
  useEffect(() => {
    const state = trail.current;
    return () => {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    };
  }, []);
  const aim = useCallback(
    (index: number) => {
      const from = aimed.current;
      if (index === from) return;
      aimed.current = index;
      if (index < 0 || from < 0 || reduceMotion) {
        head.jump(index < 0 ? MARK_OFF : index);
        tail.jump(index < 0 ? MARK_OFF : index);
        return;
      }
      animate(head, index, spring.fast);
      follow();
    },
    [head, tail, follow, reduceMotion]
  );
  useIsoLayoutEffect(() => {
    aim(activeIndex);
  }, [aim, activeIndex]);
  const spies = !controlled || !!onActiveChange;
  const idKey = items.map((item) => item.id).join("\n");

  const activeRef = useRef(activeId);
  const itemsRef = useRef(items);
  const onActiveChangeRef = useRef(onActiveChange);
  useIsoLayoutEffect(() => {
    activeRef.current = activeId;
    itemsRef.current = items;
    onActiveChangeRef.current = onActiveChange;
  });

  const select = useCallback(
    (id: string | null) => {
      if (id === activeRef.current) return;
      activeRef.current = id;
      if (!controlled) {
        // The mark leaves now: the render this asks for comes a frame late.
        aim(itemsRef.current.findIndex((item) => item.id === id));
        setSpied(id);
      }
      onActiveChangeRef.current?.(id);
    },
    [controlled, aim]
  );

  // A click picks its section at once and scrolls there. Until that scroll
  // settles the spy stands aside, or the mark would run through every
  // section on the way; it reads again on the next scroll, so a section too
  // close to the end to reach the top keeps the mark the click gave it.
  const scrollLock = useRef(false);
  const scrollLockTimer = useRef(0);

  useEffect(() => {
    if (!spies) return;
    const ids = idKey ? idKey.split("\n") : [];
    const first = () => document.getElementById(ids[0] ?? "");
    let frame = 0;
    const read = () => {
      frame = 0;
      if (scrollLock.current) return;
      const root = scrollerFor(ids[0] ?? "");
      const top = root ? root.getBoundingClientRect().top : 0;
      const scale = root ? drawnScale(root) : 1;
      let current = ids[0] ?? null;
      for (const id of ids) {
        const heading = document.getElementById(id);
        if (!heading) continue;
        if (heading.getBoundingClientRect().top <= top + landingOf(heading) * scale + 1) {
          current = id;
        }
      }
      // At the end of the scroll the last section is the current one, even
      // when it is too short to reach the top.
      const scroller = root ?? document.scrollingElement;
      if (
        scroller &&
        scroller.scrollHeight > scroller.clientHeight + 1 &&
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1
      ) {
        current = ids[ids.length - 1] ?? current;
      }
      select(current);
    };
    const reportsEnd = "onscrollend" in window;
    const release = () => {
      window.clearTimeout(scrollLockTimer.current);
      scrollLock.current = false;
    };
    // Scrolls are heard from the whole page, and only the ones that move the
    // headings count: the window's, or an element's around them. The open
    // list's own scroll, or a code block's, says nothing about the page.
    const moves = (event: Event) => {
      const target = event.target;
      if (target === document) return true;
      const heading = first();
      return !!heading && target instanceof Node && target.contains(heading);
    };
    const onScrollEnd = (event: Event) => {
      if (moves(event)) release();
    };
    const onScroll = (event: Event) => {
      if (event.type === "scroll" && !moves(event)) return;
      if (scrollLock.current) {
        window.clearTimeout(scrollLockTimer.current);
        scrollLockTimer.current = window.setTimeout(
          release,
          reportsEnd ? SCROLL_SETTLE_NET : SCROLL_SETTLE
        );
        return;
      }
      if (!frame) frame = requestAnimationFrame(read);
    };
    frame = requestAnimationFrame(read);
    const listen = { capture: true, passive: true };
    document.addEventListener("scroll", onScroll, listen);
    document.addEventListener("scrollend", onScrollEnd, listen);
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onScroll, listen);
      document.removeEventListener("scrollend", onScrollEnd, listen);
      window.removeEventListener("resize", onScroll);
    };
  }, [spies, idKey, select, scrollerFor]);

  // ── Open and closed ──────────────────────────────────────────────────────

  const navRef = useRef<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  // Set while the list stays closed after a pick: see holdClosed.
  const releasePick = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);
  // Where the open list sits against the rail, and the height it scrolls
  // inside when it is taller than the room there is.
  const [placement, setPlacement] = useState<{ y: number; maxHeight: number | null }>({
    y: 0,
    maxHeight: null,
  });
  // A list that scrolls opens scrolled to the row pointed at, and is back at
  // its top once closed. Either scroll lands in one step while the list
  // travels, so the list is moved by what is left of it: `anchor` is the
  // scroll the opening or closing is measured from, `held` what the scroller
  // holds of it. `folding` keeps the list cut to its view until it is back
  // on the rail, or the rows scrolled out of it would flash past.
  const pendingScroll = useRef(0);
  const anchor = useMotionValue(0);
  const held = useMotionValue(0);
  const [folding, setFolding] = useState(false);

  // Opening and closing are 1 value every part reads its share of, in place
  // of an animation per row: a turn back mid-way starts from where it is.
  const spread = useMotionValue(0);
  const fade = useMotionValue(0);
  useIsoLayoutEffect(() => {
    const to = open ? 1 : 0;
    // Back on the rail, the list is whole again: read from the animation's
    // own end, which a stalled frame delays with it.
    let live = true;
    const landed = () => {
      if (!live || open) return;
      spread.jump(0);
      setFolding(false);
    };
    if (!reduceMotion) {
      fade.jump(to);
      const spreading = animate(spread, to, {
        ...(open ? spring.moderate : spring.moderate.exit),
        onComplete: landed,
      });
      return () => {
        live = false;
        spreading.stop();
      };
    }
    // Nothing scales: the list is put in place and fades in, and is put
    // away once it has faded out.
    if (open) spread.jump(1);
    const fading = animate(fade, to, { ...(open ? fadeIn : fadeOut), onComplete: landed });
    return () => {
      live = false;
      fading.stop();
    };
  }, [open, reduceMotion, spread, fade]);
  // The list at the rail's scale has its rows a bar apart.
  const small = geometry.pitch / (geometry.row + ROW_GAP);
  const zoom = useTransform(() => small + (1 - small) * spread.get());
  const shown = useTransform(() =>
    reduceMotion ? fade.get() : ramp(spread.get(), 0, SHOWN_BY)
  );
  const scrolls = open && placement.maxHeight !== null;
  // Cut to the view: while it scrolls, and until it is back on the rail.
  const cut = scrolls || folding ? placement.maxHeight : null;
  const rail = useMemo<Rail>(
    () => ({
      head,
      tail,
      spread,
      zoom,
      shown,
      anchor,
      y: placement.y,
      view: cut ?? 0,
      height: railHeight,
      hidden: railHidden,
    }),
    [head, tail, spread, zoom, shown, anchor, placement.y, cut, railHeight, railHidden]
  );
  /** How far the cut rail is scrolled at this instant. */
  const railScrollNow = () => railScrollAt(head.get(), geometry.pitch, railHeight, railHidden);
  const panelY = useTransform(() => spread.get() * placement.y);
  // The card is scaled with its rows, from the rail's edge: closed, its top
  // sits where that puts every row on its bar's line.
  const cardY = useTransform(
    () =>
      (1 - spread.get()) *
      (geometry.pitch / 2 -
        railScrollNow() -
        small * (PANEL_PAD + geometry.row / 2 - anchor.get()))
  );
  // What is left of the list's scroll, and of the cut rail's: its window
  // follows the mark's head, and the list lets go of it as it opens.
  const listY = useTransform(
    () => held.get() - spread.get() * anchor.get() - (1 - spread.get()) * railScrollNow()
  );
  /** The line the list scales from: the one its bars start on. */
  const pivot =
    side === "left"
      ? `${PANEL_PAD + geometry.inset}px`
      : `calc(100% - ${PANEL_PAD + geometry.inset}px)`;
  const openTimer = useRef(0);
  const closeTimer = useRef(0);
  const pointerY = useRef(0);
  const pointerInside = useRef(false);
  const pointerType = useRef("mouse");

  const hover = useFluidHover(scrollerRef, { axis: "y" });
  const { setActiveIndex } = hover;

  // The highlight is laid out where its row will be: on the way there it
  // rides that row and takes the list's scale.
  const lit = hover.activeIndex ?? 0;
  const litY = useTransform(
    () => listY.get() + (1 - spread.get()) * restOffset(lit, geometry)
  );

  const setNavRef = useCallback(
    (node: HTMLElement | null) => {
      navRef.current = node;
      assignRef(forwardedRef, node);
    },
    [forwardedRef]
  );

  /** The bar a height on screen falls on. */
  const indexAt = (clientY: number) => {
    const nav = navRef.current;
    if (!nav) return 0;
    const at = (clientY - nav.getBoundingClientRect().top) / drawnScale(nav) + railScrollNow();
    return clamp(Math.floor(at / geometry.pitch), 0, count - 1);
  };

  /** Opens with row `index` held on its bar's line, so the row pointed at
   *  does not move, then brings the list back inside the window (or the
   *  scroll container) when that would push it past an edge. A mouse that
   *  opened it passes its height, and the row it ends up on lights at once:
   *  a pointer at rest sends no move to light it. */
  const openAt = (index: number, pointerAt?: number) => {
    const nav = navRef.current;
    if (!nav || !count) return;
    const rail = nav.getBoundingClientRect();
    const scale = drawnScale(nav);
    const bounds = scrollerFor(items[0]?.id ?? "")?.getBoundingClientRect();
    // The room there is, measured from the rail's top in the rail's own px.
    const top = (Math.max(bounds?.top ?? 0, 0) - rail.top) / scale + EDGE;
    const bottom =
      (Math.min(bounds?.bottom ?? window.innerHeight, window.innerHeight) - rail.top) / scale -
      EDGE;
    // The line row `index` is held on, its bar's, and where that row sits
    // in the list: both from the top, in the rail's own px.
    const line = (index + 0.5) * geometry.pitch - railScrollNow();
    const center = rowCenter(index, geometry);
    let y: number;
    let maxHeight: number | null = null;
    let scrollTo = 0;
    if (panelHeight > bottom - top) {
      y = top;
      maxHeight = bottom - top;
      // The row stays on its line where the list can scroll that far, and
      // inside the view either way: a focused link may have a bar out of it.
      const reach = geometry.row / 2 + PANEL_PAD;
      const at = clamp(line - y, reach, Math.max(reach, maxHeight - reach));
      scrollTo = clamp(center - at, 0, panelHeight - maxHeight);
    } else {
      y = clamp(line - center, top, bottom - panelHeight);
    }
    setFolding(false);
    pendingScroll.current = scrollTo;
    setPlacement({ y, maxHeight });
    setOpen(true);
    if (pointerAt === undefined) return;
    const under = Math.floor(
      ((pointerAt - rail.top) / scale - y + scrollTo - PANEL_PAD) / (geometry.row + ROW_GAP)
    );
    if (under < 0 || under >= count) return;
    setActiveIndex(under);
  };

  const close = useCallback(() => {
    setOpen(false);
    setActiveIndex(null);
    const scroller = scrollerRef.current;
    const scrolled = scroller?.scrollTop ?? 0;
    if (scroller) scroller.scrollTop = 0;
    // A second call finds the scroll already handed over.
    if (!scrolled && !held.get()) return;
    anchor.jump(scrolled);
    held.jump(0);
    if (scrolled) setFolding(true);
  }, [setActiveIndex, anchor, held]);

  useIsoLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!open || !scroller) return;
    scroller.scrollTop = pendingScroll.current;
    pendingScroll.current = 0;
    anchor.jump(scroller.scrollTop);
    held.jump(scroller.scrollTop);
  }, [open, anchor, held]);

  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(closeTimer.current);
      window.clearTimeout(scrollLockTimer.current);
      releasePick.current?.();
    },
    []
  );

  // A press anywhere else closes it: the way out on a touch screen, where
  // nothing ever leaves.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, close]);

  const navigate = (event: ReactMouseEvent<HTMLAnchorElement>, id: string) => {
    // A modified click is the browser's: a new tab, a download.
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const heading = document.getElementById(id);
    if (!heading) return;
    event.preventDefault();
    const root = scrollerOf(heading);
    const behavior = reduceMotion ? "auto" : "smooth";
    const landing = landingOf(heading);
    scrollLock.current = true;
    window.clearTimeout(scrollLockTimer.current);
    scrollLockTimer.current = window.setTimeout(() => {
      scrollLock.current = false;
    }, SCROLL_SETTLE);
    if (root) {
      const top =
        root.scrollTop +
        (heading.getBoundingClientRect().top - root.getBoundingClientRect().top) /
          drawnScale(root) -
        landing;
      root.scrollTo({ top, behavior });
    } else {
      window.scrollTo({
        top: window.scrollY + heading.getBoundingClientRect().top - landing,
        behavior,
      });
      // The address follows a link on the page itself, without a history
      // entry per section read. An element that scrolls is a part of the
      // page, a preview or a pane: the address is not its to change.
      window.history.replaceState(window.history.state, "", `#${id}`);
    }
    select(id);
    // A pick is done with the list: it closes, and opens again the next
    // time the pointer comes onto the rail, or clicks it.
    window.clearTimeout(openTimer.current);
    holdClosed();
    close();
    // A link followed from the keyboard (or a screen reader: a click with
    // no pointer count) takes focus along to its section.
    if (event.detail === 0) focusHeading(heading);
  };

  // After a pick, a pointer still on the rail is no new hover: the list
  // just folded back onto it. The hold lasts while the pointer stays on the
  // rail (its 8px of reach included), and only that: once it is off the
  // rail, beside it where the list was or anywhere else, coming back opens
  // the list as any hover does. Read on each move, since the click may
  // have scrolled a rail that scrolls with the page.
  const holdClosed = () => {
    releasePick.current?.();
    const nav = navRef.current;
    if (!nav) return;
    const onMove = (event: PointerEvent) => {
      const rail = nav.getBoundingClientRect();
      const reach = 8 * drawnScale(nav);
      const { clientX: x, clientY: y } = event;
      if (
        x >= rail.left - reach &&
        x <= rail.right + reach &&
        y >= rail.top - reach &&
        y <= rail.bottom + reach
      ) {
        return;
      }
      release();
    };
    const release = () => {
      document.removeEventListener("pointermove", onMove);
      releasePick.current = null;
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    releasePick.current = release;
  };

  // Rows are memoized: the handler they get never changes, and calls the
  // latest one.
  const navigateRef = useRef(navigate);
  useIsoLayoutEffect(() => {
    navigateRef.current = navigate;
  });
  const onNavigate = useCallback(
    (event: ReactMouseEvent<HTMLAnchorElement>, id: string) => navigateRef.current(event, id),
    []
  );

  if (!count) return null;

  return (
    <nav
      ref={setNavRef}
      aria-label="Table of contents"
      data-slot="table-of-contents"
      data-side={side}
      data-open={open ? "" : undefined}
      className={cn(
        // The rail is thin: its pseudo-element widens what the pointer can
        // land on by 8px a side.
        "group/toc relative shrink-0 before:absolute before:-inset-2 before:content-['']",
        // On the nav, not the list: a sticky or moved rail is a layer of its
        // own, and a z-index inside it can't rise over the page. Closed, it
        // stays over the page's content while the list fades out.
        open ? "z-[var(--z-popover,60)]" : "z-[var(--z-sticky,30)]",
        sizeClasses.text,
        className
      )}
      style={{ width: RAIL_WIDTH, height: railHeight, ...style }}
      data-cut={railHidden > 0 ? "" : undefined}
      {...props}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        pointerType.current = event.pointerType;
        if (event.pointerType !== "mouse") return;
        pointerInside.current = true;
        pointerY.current = event.clientY;
        window.clearTimeout(closeTimer.current);
        if (open || releasePick.current) return;
        window.clearTimeout(openTimer.current);
        openTimer.current = window.setTimeout(
          () => openAt(indexAt(pointerY.current), pointerY.current),
          OPEN_DELAY
        );
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        pointerY.current = event.clientY;
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        if (event.pointerType !== "mouse") return;
        pointerInside.current = false;
        window.clearTimeout(openTimer.current);
        window.clearTimeout(closeTimer.current);
        closeTimer.current = window.setTimeout(() => {
          // Keyboard focus inside holds it open on its own.
          const focused = document.activeElement;
          if (focused && navRef.current?.contains(focused) && isFocusVisible(focused)) return;
          close();
        }, CLOSE_DELAY);
      }}
      onPointerDown={(event) => {
        props.onPointerDown?.(event);
        pointerType.current = event.pointerType;
      }}
      onClick={(event) => {
        onClick?.(event);
        // A tap on the closed rail, or a click before the rest delay ran
        // out, opens it there. A link's own click is the link's.
        if (open || (event.target as HTMLElement).closest("[data-toc-index]")) return;
        window.clearTimeout(openTimer.current);
        releasePick.current?.();
        openAt(
          indexAt(event.clientY),
          pointerType.current === "mouse" ? event.clientY : undefined
        );
      }}
      onFocus={(event) => {
        onFocus?.(event);
        const link = (event.target as HTMLElement).closest<HTMLElement>("[data-toc-index]");
        if (!link) return;
        // The highlight follows focus, as in a Dropdown: in the open list it
        // is the focus indicator. Closed, only keyboard focus opens it.
        const index = Number(link.dataset.tocIndex);
        if (!open && !isFocusVisible(link)) return;
        if (!open) openAt(index);
        setActiveIndex(index);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        if (navRef.current?.contains(event.relatedTarget as Node | null)) return;
        if (!pointerInside.current) close();
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Escape") {
          if (!open) return;
          event.stopPropagation();
          close();
          return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        const links = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>("[data-toc-index]")
        );
        const at = links.indexOf(document.activeElement as HTMLElement);
        if (at < 0) return;
        event.preventDefault();
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? links.length - 1
              : Math.min(Math.max(at + (event.key === "ArrowDown" ? 1 : -1), 0), links.length - 1);
        links[next]?.focus();
      }}
    >
      <motion.div
        data-slot="table-of-contents-panel"
        className={cn(
          "absolute top-0 w-max min-w-32 max-w-[min(17.5rem,calc(100vw-2rem))]",
          // Closed, only the rail takes the pointer: the list's box is
          // still laid out at its open size around it.
          !open && "pointer-events-none"
        )}
        // The list overhangs the rail by its own padding, so a label starts
        // on the line its bar started on.
        style={{ [side]: -(PANEL_PAD + geometry.inset), y: panelY }}
      >
        {/* The menus' surface under the labels. */}
        <motion.div
          aria-hidden="true"
          data-slot="table-of-contents-surface"
          className="pointer-events-none absolute inset-0"
          style={{ opacity: shown, y: cardY, scale: zoom, transformOrigin: `${pivot} 0px` }}
        >
          <Elevated offset={2} shadowLevel={3} className={cn("size-full", shape.container)} />
        </motion.div>
        <div
          ref={scrollerRef}
          data-slot="table-of-contents-list"
          className={cn(
            "relative",
            // The fade tells there is more: the scrollbar would only crowd
            // a list this narrow. `scroll-fade` ships with ScrollArea.
            scrolls &&
              "scroll-fade overflow-y-auto overscroll-contain [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden",
            folding && "overflow-hidden"
          )}
          style={{ maxHeight: cut ?? undefined }}
          onMouseMove={hover.handlers.onMouseMove}
          onMouseEnter={hover.handlers.onMouseEnter}
          onMouseLeave={hover.handlers.onMouseLeave}
          onClick={hover.handlers.onClick}
        >
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              opacity: shown,
              y: litY,
              scale: zoom,
              transformOrigin: `${pivot} ${rowCenter(lit, geometry)}px`,
            }}
          >
            <FluidHoverHighlight hover={hover} hidden={!open} className={shape.bg} />
          </motion.div>
          <motion.ul
            className="relative m-0 flex list-none flex-col gap-0.5 p-1"
            style={{ y: listY }}
          >
            {items.map((item, index) => (
              <Row
                key={item.id}
                item={item}
                index={index}
                active={item.id === activeId}
                open={open}
                side={side}
                geometry={geometry}
                rail={rail}
                registerItem={hover.registerItem}
                onNavigate={onNavigate}
              />
            ))}
          </motion.ul>
        </div>
      </motion.div>
    </nav>
  );
}

const TableOfContents = forwardRef<HTMLElement, TableOfContentsProps>((props, ref) => (
  <TableOfContentsBody navRef={ref} {...props} />
));
TableOfContents.displayName = "TableOfContents";

export { TableOfContents, useHeadings };
export type { TableOfContentsProps, TableOfContentsItem };
