"use client";

/* eslint-disable @next/next/no-img-element -- covers are any caller URL; next/image needs that host in next.config and only works in Next */

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  Reorder,
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/springs";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { typeClass } from "@/lib/size-context";
import { useIcons } from "@/lib/icon-context";
import { surfaceClasses } from "@/lib/surface-classes";
import { SurfaceProvider, useSurface } from "@/lib/surface-context";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { Button } from "@/components/ui/button";
import { Slider } from "@/registry/radix/slider";
import { Tabs, TabsItem, TabsPanel } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// A music player in 3 views. `mini` is a bar: cover, title, play, next.
// `card` adds the waveform, previous and the volume. `full` opens a panel
// beside the card for the queue and the lyrics.
//
//   <MusicPlayer tracks={[{ id: "1", title: "Low Tide", src: "/low-tide.mp3" }]} />
//
// The cover, the title and the play button are the same elements in every
// view, so changing view moves them to their new place instead of swapping
// one layout for another, and a change reversed halfway turns around from
// wherever they are.
//
// It plays through one <audio> element, so any file or stream a browser can
// play works, and the system's media keys and lock screen control it.
//
// Keys, while focus is anywhere in the player: Space or K plays and pauses,
// ← → seek 5 seconds, ⇧← ⇧→ change track, ↑ ↓ set the volume, M mutes,
// H likes, S shuffles, R repeats, Q and L open the queue and the lyrics,
// Esc steps the view back down.
// ---------------------------------------------------------------------------

type MusicPlayerView = "mini" | "card" | "full";
type MusicPlayerPanel = "queue" | "lyrics";
type MusicPlayerRepeat = "off" | "all" | "one";

interface MusicPlayerLyric {
  /** When the line starts, in seconds. */
  time: number;
  text: string;
}

interface MusicPlayerTrack {
  id: string;
  title: string;
  artist?: string;
  /** Anything an <audio> element plays: a file, a blob URL, a stream. */
  src: string;
  /** Square cover image. Without one the cover is a plain tile. */
  cover?: string;
  /** Seconds. Shown until the file reports its own length, and in the queue
   *  for tracks that have not loaded. */
  duration?: number;
  /** The track's loudness over time, any number of samples from 0 to 1.
   *  Without them the scrubber draws bars of one height. */
  peaks?: readonly number[];
  /** Lines in time order. A player whose tracks have none has no lyrics tab. */
  lyrics?: readonly MusicPlayerLyric[];
}

// ─── Rules, as pure functions (exported for the unit tests) ───────────────

/** 0:07, 3:42, 1:02:09. Negative and NaN read as 0:00. */
function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** "1 minute 2 seconds", for a screen reader: "1:02" reads as a clock time. */
function spokenTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (m > 0) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
  if (s > 0 || m === 0) parts.push(`${s} second${s === 1 ? "" : "s"}`);
  return parts.join(" ");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Fits a waveform to a number of bars. Each bar takes the loudest sample in
 *  its slice, so a short peak survives being drawn narrow. */
function resamplePeaks(peaks: readonly number[], count: number): number[] {
  if (count <= 0 || peaks.length === 0) return [];
  const out = new Array<number>(count);
  for (let i = 0; i < count; i++) {
    const from = Math.floor((i * peaks.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * peaks.length) / count));
    let max = 0;
    for (let j = from; j < to && j < peaks.length; j++) max = Math.max(max, peaks[j]);
    out[i] = max;
  }
  return out;
}

/** How fast a drag scrubs, by how far the pointer has moved off the track:
 *  full speed on it, then half, then a quarter. */
function scrubRate(distance: number): 1 | 0.5 | 0.25 {
  const d = Math.abs(distance);
  if (d < 48) return 1;
  if (d < 112) return 0.5;
  return 0.25;
}

/** How much a bar swells for a pointer `distance` px away: 1 under the
 *  pointer, fading to 0 about 3 bars out on each side. */
function swell(distance: number, radius = 14): number {
  return Math.exp(-(distance * distance) / (2 * radius * radius));
}

interface PickNextInput {
  /** Track ids in queue order. */
  order: readonly string[];
  currentId: string;
  shuffle: boolean;
  repeat: MusicPlayerRepeat;
  /** Ids already played since shuffle last ran out. */
  played: ReadonlySet<string>;
  /** True when the track ran out by itself, false when Next was pressed.
   *  Only a track that ends by itself repeats under `one`. */
  auto: boolean;
  random?: () => number;
}

/** The track that follows the current one, or null when the queue is over.
 *  Shuffle draws from what has not played yet, so nothing comes up twice
 *  before everything has come up once. */
function pickNext({
  order,
  currentId,
  shuffle,
  repeat,
  played,
  auto,
  random = Math.random,
}: PickNextInput): string | null {
  if (order.length === 0) return null;
  if (auto && repeat === "one") return currentId;
  if (shuffle) {
    const fresh = order.filter((id) => id !== currentId && !played.has(id));
    if (fresh.length > 0) return fresh[Math.floor(random() * fresh.length)];
    if (repeat === "off" && auto) return null;
    const rest = order.filter((id) => id !== currentId);
    return rest.length > 0 ? rest[Math.floor(random() * rest.length)] : currentId;
  }
  const i = order.indexOf(currentId);
  if (i < order.length - 1) return order[i + 1];
  // Past the last track. Pressing Next always wraps; playing out only wraps
  // when the queue repeats.
  return repeat === "off" && auto ? null : order[0];
}

/** Previous restarts the track once it is more than 3 seconds in. */
const RESTART_AFTER = 3;

function pickPrevious(
  order: readonly string[],
  currentId: string,
  history: readonly string[]
): string {
  const last = history[history.length - 1];
  if (last !== undefined && order.includes(last)) return last;
  const i = order.indexOf(currentId);
  return order[(i - 1 + order.length) % order.length] ?? currentId;
}

/** Moves one item of a list by `delta` places, clamped to the ends. */
function moveItem<T>(list: readonly T[], from: number, delta: number): T[] {
  const to = clamp(from + delta, 0, list.length - 1);
  if (from < 0 || from >= list.length || to === from) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** The line being sung at `time`: the last one that has started. -1 before
 *  the first line. */
function activeLine(lyrics: readonly MusicPlayerLyric[], time: number): number {
  let lo = 0;
  let hi = lyrics.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lyrics[mid].time <= time) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** The queue order after the `tracks` prop changes: tracks that are still
 *  there keep their place, new ones join at the end. */
function reconcileOrder(order: readonly string[], ids: readonly string[]): string[] {
  const known = new Set(ids);
  const kept = order.filter((id) => known.has(id));
  const seen = new Set(kept);
  return [...kept, ...ids.filter((id) => !seen.has(id))];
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

const FOCUS_RING =
  "outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]";

// ─── Scrubber ─────────────────────────────────────────────────────────────

const BAR = 2;
const GAP = 2;
const SCRUBBER_HEIGHT = 48;
/** The height of every bar when a track has no `peaks`. */
const FLAT_PEAK = 0.32;

interface MusicPlayerScrubberProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** Seconds into the track, live: a motion value, so the bars follow it
   *  without anything re-rendering. */
  time: MotionValue<number>;
  /** Seconds. */
  duration: number;
  /** The track's loudness over time, any number of samples from 0 to 1. */
  peaks?: readonly number[];
  /** Called once, when a drag is released or a key moves the position. */
  onSeek: (time: number) => void;
  /** The time a drag is holding, or null once it is released. */
  onScrub?: (time: number | null) => void;
  disabled?: boolean;
}

/**
 * The track as a row of bars. What has played is dark, the rest is faint.
 * Bars swell under the pointer, a time rides above it, and the stretch
 * between the playhead and the pointer lights halfway to show what a click
 * would skip. Pull the pointer away from the bars during a drag and the same
 * movement covers half, then a quarter of the time.
 *
 * One slider to a keyboard and a screen reader: arrows move 5 seconds, Page
 * Up and Page Down 30, Home and End jump to the ends.
 */
const MusicPlayerScrubber = forwardRef<HTMLDivElement, MusicPlayerScrubberProps>(
  (
    { time, duration, peaks, onSeek, onScrub, disabled = false, className, style, ...props },
    ref
  ) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const bubbleRef = useRef<HTMLSpanElement>(null);
    const reduceMotion = useReducedMotion() ?? false;

    // Pointer x in px from the left edge, how present the hover is (0 to 1),
    // and the time a drag is holding (-1 when there is no drag).
    const hoverX = useMotionValue(0);
    const presence = useMotionValue(0);
    const scrub = useMotionValue(-1);

    const box = useRef({ width: 0, dpr: 1 });
    const bars = useRef<number[]>([]);
    const colors = useRef({ played: "#000", rest: "#888" });
    const frame = useRef(0);
    const drag = useRef<{ lastX: number; originY: number; value: number } | null>(null);

    const draw = useCallback(() => {
      frame.current = 0;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      const { width, dpr } = box.current;
      if (!canvas || !ctx || width === 0) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, SCRUBBER_HEIGHT);

      const list = bars.current;
      const held = scrub.get();
      const at = held >= 0 ? held : time.get();
      const playedTo = duration > 0 ? (at / duration) * width : 0;
      const strength = presence.get();
      const pointer = hoverX.get();
      const mid = SCRUBBER_HEIGHT / 2;

      for (let i = 0; i < list.length; i++) {
        const x = i * (BAR + GAP);
        const center = x + BAR / 2;
        // At rest a bar uses at most 70% of the height, which leaves the
        // swell room to grow into.
        const lift = reduceMotion ? 0 : swell(center - pointer) * strength;
        const h = Math.max(2, list[i] * SCRUBBER_HEIGHT * (0.7 + 0.3 * lift) + lift * 4);
        const isPlayed = center <= playedTo;
        // The preview only runs forward from the playhead.
        const between = strength > 0 && !isPlayed && center <= pointer && pointer > playedTo;
        ctx.fillStyle = isPlayed ? colors.current.played : colors.current.rest;
        ctx.globalAlpha = isPlayed ? 1 : between ? 0.42 + 0.3 * strength : 0.42;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, mid - h / 2, BAR, h, 1);
        else ctx.rect(x, mid - h / 2, BAR, h);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }, [duration, hoverX, presence, reduceMotion, scrub, time]);

    const requestDraw = useCallback(() => {
      if (frame.current === 0) frame.current = requestAnimationFrame(draw);
    }, [draw]);

    useMotionValueEvent(time, "change", requestDraw);
    useMotionValueEvent(hoverX, "change", requestDraw);
    useMotionValueEvent(presence, "change", requestDraw);
    useMotionValueEvent(scrub, "change", requestDraw);

    // Sized to its box: the bar count follows the width, and the backing
    // store follows the screen's pixel density so bars stay sharp.
    useEffect(() => {
      const root = rootRef.current;
      const canvas = canvasRef.current;
      if (!root || !canvas) return;
      const measure = () => {
        const width = root.clientWidth;
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        box.current = { width, dpr };
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(SCRUBBER_HEIGHT * dpr);
        const count = Math.max(0, Math.floor((width + GAP) / (BAR + GAP)));
        bars.current =
          peaks && peaks.length > 0
            ? resamplePeaks(peaks, count)
            : new Array<number>(count).fill(FLAT_PEAK);
        draw();
      };
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(root);
      return () => {
        observer.disconnect();
        cancelAnimationFrame(frame.current);
        frame.current = 0;
      };
    }, [peaks, draw]);

    // The bars take the theme's 2 text colors, read off the canvas itself,
    // and again whenever the theme flips.
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const read = () => {
        const computed = getComputedStyle(canvas);
        colors.current = { played: computed.color, rest: computed.outlineColor };
        requestDraw();
      };
      read();
      const observer = new MutationObserver(read);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme"],
      });
      const media = window.matchMedia?.("(prefers-color-scheme: dark)");
      media?.addEventListener?.("change", read);
      return () => {
        observer.disconnect();
        media?.removeEventListener?.("change", read);
      };
    }, [requestDraw]);

    const writeBubble = useCallback((seconds: number, rate: number) => {
      const bubble = bubbleRef.current;
      if (!bubble) return;
      const speed = rate === 1 ? "" : rate === 0.5 ? " · ½ speed" : " · ¼ speed";
      bubble.textContent = formatTime(seconds) + speed;
    }, []);

    const show = useCallback(() => {
      animate(presence, 1, spring.fast);
    }, [presence]);

    const hide = useCallback(() => {
      if (drag.current) return;
      animate(presence, 0, { type: "tween", ...spring.fast.exit });
    }, [presence]);

    const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled || duration <= 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0) return;
      const active = drag.current;
      if (active) {
        // Fine scrubbing: each move adds its own share of the track, scaled
        // by how far the pointer has been pulled off the bars.
        const rate = scrubRate(e.clientY - active.originY);
        const dx = e.clientX - active.lastX;
        active.lastX = e.clientX;
        active.value = clamp(active.value + (dx / rect.width) * duration * rate, 0, duration);
        scrub.set(active.value);
        onScrub?.(active.value);
        hoverX.set((active.value / duration) * rect.width);
        writeBubble(active.value, rate);
        return;
      }
      const x = clamp(e.clientX - rect.left, 0, rect.width);
      hoverX.set(x);
      writeBubble((x / rect.width) * duration, 1);
    };

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled || duration <= 0 || e.button !== 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const x = clamp(e.clientX - rect.left, 0, rect.width);
      const value = (x / rect.width) * duration;
      drag.current = { lastX: e.clientX, originY: rect.top + rect.height / 2, value };
      scrub.set(value);
      onScrub?.(value);
      hoverX.set(x);
      writeBubble(value, 1);
      show();
    };

    const release = (e: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
      const active = drag.current;
      if (!active) return;
      drag.current = null;
      if (commit) onSeek(active.value);
      scrub.set(-1);
      onScrub?.(null);
      // A touch has no hover to go back to, and a mouse may have been
      // released far from the bars.
      const rect = e.currentTarget.getBoundingClientRect();
      const inside =
        e.pointerType === "mouse" &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inside) hide();
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      props.onKeyDown?.(e);
      if (disabled || e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const now = time.get();
      const to =
        e.key === "ArrowRight" || e.key === "ArrowUp"
          ? now + 5
          : e.key === "ArrowLeft" || e.key === "ArrowDown"
            ? now - 5
            : e.key === "PageUp"
              ? now + 30
              : e.key === "PageDown"
                ? now - 30
                : e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? duration
                    : null;
      if (to === null) return;
      e.preventDefault();
      e.stopPropagation();
      onSeek(clamp(to, 0, duration));
    };

    // The slider's value for assistive tech, written once a second rather
    // than once a frame.
    const spoken = useRef(-1);
    const writeValue = useCallback(
      (seconds: number) => {
        const whole = Math.floor(seconds);
        if (whole === spoken.current) return;
        spoken.current = whole;
        const root = rootRef.current;
        if (!root) return;
        root.setAttribute("aria-valuenow", String(whole));
        root.setAttribute("aria-valuetext", `${spokenTime(whole)} of ${spokenTime(duration)}`);
      },
      [duration]
    );
    useMotionValueEvent(time, "change", writeValue);
    useEffect(() => {
      spoken.current = -1;
      writeValue(time.get());
    }, [time, writeValue]);

    // The bubble follows the pointer and stays inside the track's ends.
    const bubbleX = useTransform(hoverX, (x) =>
      clamp(x, 18, Math.max(18, box.current.width - 18))
    );

    return (
      <div
        aria-label="Seek"
        {...props}
        ref={mergeRefs(ref, rootRef)}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-orientation="horizontal"
        aria-disabled={disabled || undefined}
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-valuenow={0}
        data-slot="music-player-scrubber"
        className={cn(
          "relative w-full cursor-pointer touch-none select-none rounded-[var(--shape-input-radius,8px)]",
          FOCUS_RING,
          disabled && "cursor-default opacity-50",
          className
        )}
        style={{ height: SCRUBBER_HEIGHT, ...style }}
        onPointerEnter={(e) => {
          props.onPointerEnter?.(e);
          if (!disabled && duration > 0 && e.pointerType === "mouse") show();
        }}
        onPointerLeave={(e) => {
          props.onPointerLeave?.(e);
          hide();
        }}
        onPointerMove={(e) => {
          props.onPointerMove?.(e);
          onPointerMove(e);
        }}
        onPointerDown={(e) => {
          props.onPointerDown?.(e);
          onPointerDown(e);
        }}
        onPointerUp={(e) => {
          props.onPointerUp?.(e);
          release(e, true);
        }}
        onPointerCancel={(e) => {
          props.onPointerCancel?.(e);
          release(e, false);
        }}
        onKeyDown={onKeyDown}
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          className="block h-full w-full text-foreground outline-muted-foreground"
        />
        <motion.span
          aria-hidden
          className="pointer-events-none absolute bottom-full left-0 mb-1"
          style={{ x: bubbleX, opacity: presence }}
        >
          <span
            ref={bubbleRef}
            className={cn(
              "block -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 tabular-nums text-background",
              typeClass("micro")
            )}
          />
        </motion.span>
      </div>
    );
  }
);
MusicPlayerScrubber.displayName = "MusicPlayerScrubber";

// ─── Queue ────────────────────────────────────────────────────────────────

interface QueueProps {
  tracks: readonly MusicPlayerTrack[];
  currentId: string;
  playing: boolean;
  reorderable: boolean;
  durationOf: (track: MusicPlayerTrack) => number | undefined;
  onPick: (track: MusicPlayerTrack, cover: HTMLElement | null) => void;
  onReorder: (ids: string[]) => void;
}

/** Every track in play order. The hover fill glides between rows and stands
 *  aside during a drag; a row moves by its grip or, with the grip focused,
 *  by the up and down arrows. */
function Queue({ tracks, currentId, playing, reorderable, durationOf, onPick, onReorder }: QueueProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shape = useShape();
  const hover = useFluidHover(containerRef);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const ids = tracks.map((t) => t.id);

  const move = (track: MusicPlayerTrack, delta: number) => {
    const from = ids.indexOf(track.id);
    const next = moveItem(ids, from, delta);
    const to = next.indexOf(track.id);
    if (to === from) return;
    onReorder(next);
    setAnnouncement(`${track.title}, ${to + 1} of ${ids.length}`);
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={hover.handlers.onMouseEnter}
      onMouseMove={hover.handlers.onMouseMove}
      onMouseLeave={hover.handlers.onMouseLeave}
      onClick={hover.handlers.onClick}
    >
      <FluidHoverHighlight hover={hover} hidden={draggingId !== null} className={shape.bg} />
      <Reorder.Group
        as="ol"
        axis="y"
        values={ids}
        onReorder={(next) => onReorder(next as string[])}
        aria-label="Queue"
        className="relative flex flex-col"
      >
        {tracks.map((track, index) => (
          <QueueRow
            key={track.id}
            track={track}
            index={index}
            current={track.id === currentId}
            playing={playing}
            reorderable={reorderable}
            duration={durationOf(track)}
            registerItem={hover.registerItem}
            dragging={draggingId === track.id}
            onDragChange={(on) => setDraggingId(on ? track.id : null)}
            onMove={(delta) => move(track, delta)}
            onPick={onPick}
          />
        ))}
      </Reorder.Group>
      <span className="sr-only" aria-live="assertive">
        {announcement}
      </span>
    </div>
  );
}

interface QueueRowProps {
  track: MusicPlayerTrack;
  index: number;
  current: boolean;
  playing: boolean;
  reorderable: boolean;
  duration: number | undefined;
  registerItem: (index: number, element: HTMLElement | null) => void;
  dragging: boolean;
  onDragChange: (dragging: boolean) => void;
  onMove: (delta: number) => void;
  onPick: (track: MusicPlayerTrack, cover: HTMLElement | null) => void;
}

function QueueRow({
  track,
  index,
  current,
  playing,
  reorderable,
  duration,
  registerItem,
  dragging,
  onDragChange,
  onMove,
  onPick,
}: QueueRowProps) {
  const ref = useRef<HTMLLIElement>(null);
  const coverRef = useRef<HTMLSpanElement>(null);
  const controls = useDragControls();
  const shape = useShape();
  const icons = useIcons();
  const surface = useSurface();
  const Grip = icons["grip-vertical"];
  useRegisterFluidHoverItem(registerItem, index, ref);

  const onGripKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    e.stopPropagation();
    onMove(e.key === "ArrowUp" ? -1 : 1);
  };

  return (
    <Reorder.Item
      as="li"
      ref={ref}
      value={track.id}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => onDragChange(true)}
      onDragEnd={() => onDragChange(false)}
      transition={spring.moderate}
      aria-current={current ? "true" : undefined}
      className={cn(
        "group/row relative flex h-[52px] items-center",
        shape.item,
        // Lifted off the list while it is dragged, 2 surfaces up.
        dragging && cn("z-10", surfaceClasses(surface + 2, surface + 2))
      )}
    >
      <button
        type="button"
        onClick={() => onPick(track, coverRef.current)}
        className={cn(
          "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 pl-2 pr-1 text-left",
          !reorderable && "pr-2",
          shape.item,
          FOCUS_RING
        )}
      >
        <span ref={coverRef} className="relative size-9 shrink-0 overflow-hidden rounded-[4px] bg-hover">
          {track.cover && (
            <img src={track.cover} alt="" draggable={false} className="size-full object-cover" />
          )}
          {current && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/45">
              <Levels playing={playing} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          {/* The ghost span holds the row at its semibold width, so the
              title never shifts when its track starts playing. */}
          <span className={cn("grid", typeClass("body"))}>
            <span
              aria-hidden
              className="invisible col-start-1 row-start-1 truncate"
              style={{ fontVariationSettings: fontWeights.semibold }}
            >
              {track.title}
            </span>
            <span
              className="col-start-1 row-start-1 truncate text-foreground transition-[font-variation-settings] duration-80"
              style={{
                fontVariationSettings: current ? fontWeights.semibold : fontWeights.normal,
              }}
            >
              {track.title}
            </span>
          </span>
          {track.artist && (
            <span className={cn("block truncate text-muted-foreground", typeClass("caption"))}>
              {track.artist}
            </span>
          )}
        </span>
        {duration !== undefined && (
          <span className={cn("shrink-0 tabular-nums text-muted-foreground", typeClass("caption"))}>
            {formatTime(duration)}
          </span>
        )}
      </button>
      {reorderable && (
        <button
          type="button"
          aria-label={`Reorder ${track.title}`}
          aria-keyshortcuts="ArrowUp ArrowDown"
          data-music-player-reorder=""
          onPointerDown={(e) => controls.start(e)}
          onKeyDown={onGripKey}
          className={cn(
            "flex h-full w-8 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing",
            // Quiet until the row is pointed at or the grip has focus;
            // always shown where there is no hover to reveal it.
            "opacity-0 transition-opacity duration-80 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100",
            dragging && "opacity-100",
            shape.item,
            FOCUS_RING
          )}
        >
          <Grip size={14} strokeWidth={1.5} />
        </button>
      )}
    </Reorder.Item>
  );
}

/** 3 bars over the playing row's cover. They rise and fall while the track
 *  plays, each at its own pace, rest as 3 dots when it is paused, and hold
 *  still with reduced motion. */
function Levels({ playing }: { playing: boolean }) {
  const reduceMotion = useReducedMotion() ?? false;
  const moving = playing && !reduceMotion;
  return (
    <span aria-hidden className="flex h-3.5 items-end gap-[2px]">
      {[0.9, 0.5, 0.7].map((peak, i) => (
        <motion.span
          key={i}
          className="h-full w-[3px] origin-bottom rounded-[1px] bg-white"
          initial={false}
          animate={{ scaleY: moving ? [0.25, peak, 0.4, 1, 0.25] : playing ? peak : 0.2 }}
          transition={
            moving
              ? {
                  // Paced off the slow tier, a different multiple per bar so
                  // the 3 never line up.
                  duration: spring.slow.duration * (4 + i * 1.5),
                  repeat: Infinity,
                  ease: "easeInOut",
                }
              : spring.fast
          }
        />
      ))}
    </span>
  );
}

// ─── Lyrics ───────────────────────────────────────────────────────────────

/** How long the list stops following after a scroll by hand, so reading
 *  ahead is not undone by the next line. */
const LYRICS_HOLD_MS = 4000;

interface LyricsProps {
  track: MusicPlayerTrack;
  time: MotionValue<number>;
  onSeek: (time: number) => void;
}

/** The lyrics in time with the track: the line being sung is dark and
 *  heavier, and the list keeps it in the middle. Click a line to jump to it. */
function Lyrics({ track, time, onSeek }: LyricsProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const holdUntil = useRef(0);
  const scrolling = useRef<ReturnType<typeof animate> | null>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const lyrics = useMemo(() => track.lyrics ?? [], [track.lyrics]);

  // The position changes every frame; the line changes every few seconds.
  // Only a new line re-renders.
  const [active, setActive] = useState(() => activeLine(lyrics, time.get()));
  useMotionValueEvent(time, "change", (t) => {
    const index = activeLine(lyrics, t);
    setActive((prev) => (prev === index ? prev : index));
  });
  const [shownTrack, setShownTrack] = useState(track.id);
  if (shownTrack !== track.id) {
    setShownTrack(track.id);
    setActive(activeLine(lyrics, 0));
  }

  useEffect(() => {
    holdUntil.current = 0;
  }, [track.id]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (performance.now() < holdUntil.current) return;
    const line = lineRefs.current[Math.max(active, 0)];
    if (!line) return;
    const target = Math.max(0, line.offsetTop - (scroller.clientHeight - line.offsetHeight) / 2);
    scrolling.current?.stop();
    if (reduceMotion) {
      scroller.scrollTop = target;
      return;
    }
    scrolling.current = animate(scroller.scrollTop, target, {
      ...spring.slow,
      onUpdate: (value) => {
        scroller.scrollTop = value;
      },
    });
    return () => scrolling.current?.stop();
  }, [active, reduceMotion, track.id]);

  const hold = () => {
    scrolling.current?.stop();
    holdUntil.current = performance.now() + LYRICS_HOLD_MS;
  };

  if (lyrics.length === 0) {
    return (
      <p className={cn("px-3 py-6 text-muted-foreground", typeClass("body"))}>
        No lyrics for this track.
      </p>
    );
  }

  return (
    <div
      ref={scrollerRef}
      onWheel={hold}
      onTouchMove={hold}
      onKeyDown={(e) => {
        if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) hold();
      }}
      data-music-player-scroll=""
      // A size container, so the list's padding can be half the scroller's
      // height: the first and the last line can then sit in the middle too.
      style={{ containerType: "size" }}
      className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
    >
      <ol aria-label={`Lyrics of ${track.title}`} className="flex flex-col gap-1 px-1 py-[calc(50cqh-20px)]">
        {lyrics.map((line, i) => (
          <li key={`${track.id}-${i}`}>
            <button
              ref={(node) => {
                lineRefs.current[i] = node;
              }}
              type="button"
              aria-current={i === active ? "true" : undefined}
              onClick={() => {
                holdUntil.current = 0;
                onSeek(line.time);
              }}
              className={cn(
                "block w-full cursor-pointer rounded-md px-2 py-1.5 text-left",
                typeClass("title"),
                "transition-[color,font-variation-settings] duration-80",
                FOCUS_RING,
                i === active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
              style={{
                fontVariationSettings: i === active ? fontWeights.semibold : fontWeights.normal,
              }}
            >
              {line.text}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ─── Small parts ──────────────────────────────────────────────────────────

const GLYPH_SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };
const GLYPH_HIDDEN = { opacity: 0, scale: 0.6, filter: "blur(4px)" };
const GLYPH_ENTER = {
  type: "tween" as const,
  duration: spring.fast.duration,
  ease: "easeOut" as const,
};
const GLYPH_LEAVE = { type: "tween" as const, ...spring.fast.exit, ease: "easeIn" as const };

/** The card (352px) and the panel (340px) side by side. */
const SIDE_BY_SIDE = 692;

// The view change rides the slow tier: the whole surface moves.
const MORPH = { layout: spring.slow };

/** A control that only some views have: it fades in and out in place, and
 *  with `layout` slides along with its neighbours. */
function Appear({
  show,
  layout = false,
  children,
}: {
  show: boolean;
  layout?: boolean;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {show && (
        <motion.div
          layout={layout}
          data-music-player-part="extra"
          className="flex shrink-0"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1, transition: { ...spring.slow, layout: spring.slow } }}
          exit={{ opacity: 0, scale: 0.6, transition: spring.fast.exit }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Elapsed on the left, what is left on the right. During a drag both show
 *  the time being held. Written straight to the text once a second. */
function Clock({
  time,
  duration,
  held,
}: {
  time: MotionValue<number>;
  duration: number;
  held: number | null;
}) {
  const elapsedRef = useRef<HTMLSpanElement>(null);
  const leftRef = useRef<HTMLSpanElement>(null);
  const shown = useRef(-1);

  const write = useCallback(
    (seconds: number) => {
      const whole = Math.floor(seconds);
      if (whole === shown.current) return;
      shown.current = whole;
      if (elapsedRef.current) elapsedRef.current.textContent = formatTime(whole);
      if (leftRef.current) {
        leftRef.current.textContent = `-${formatTime(Math.max(0, Math.ceil(duration) - whole))}`;
      }
    },
    [duration]
  );

  useMotionValueEvent(time, "change", (t) => {
    if (held === null) write(t);
  });
  useEffect(() => {
    shown.current = -1;
    write(held ?? time.get());
  }, [held, time, write]);

  return (
    <div
      aria-hidden
      className={cn("mt-1 flex justify-between tabular-nums text-muted-foreground", typeClass("caption"))}
    >
      <span ref={elapsedRef}>0:00</span>
      <span ref={leftRef}>-0:00</span>
    </div>
  );
}

/** Mini has no waveform: a hairline along the bottom edge keeps the position
 *  in view. */
function Hairline({ time, duration }: { time: MotionValue<number>; duration: number }) {
  const scaleX = useTransform(time, (t) => (duration > 0 ? clamp(t / duration, 0, 1) : 0));
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-hover"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: spring.slow }}
      exit={{ opacity: 0, transition: spring.fast.exit }}
    >
      <motion.div className="h-full origin-left bg-foreground" style={{ scaleX }} />
    </motion.div>
  );
}

// ─── MusicPlayer ──────────────────────────────────────────────────────────

interface MusicPlayerProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** The queue, in play order. */
  tracks: readonly MusicPlayerTrack[];
  /** The current track, controlled. */
  trackId?: string;
  /** The track to start on. Defaults to the first. */
  defaultTrackId?: string;
  onTrackChange?: (track: MusicPlayerTrack) => void;
  /** `mini` is a bar, `card` adds the waveform and the volume, `full` opens
   *  the queue and lyrics panel. Controlled. */
  view?: MusicPlayerView;
  defaultView?: MusicPlayerView;
  onViewChange?: (view: MusicPlayerView) => void;
  /** Which tab the panel shows, controlled. */
  panel?: MusicPlayerPanel;
  defaultPanel?: MusicPlayerPanel;
  onPanelChange?: (panel: MusicPlayerPanel) => void;
  /** 0 to 1. */
  defaultVolume?: number;
  defaultShuffle?: boolean;
  defaultRepeat?: MusicPlayerRepeat;
  /** Shows the heart on the current track. */
  likeable?: boolean;
  /** Ids of the tracks liked at the start. */
  defaultLiked?: readonly string[];
  onLikedChange?: (ids: string[]) => void;
  /** Lets the queue be reordered, by dragging a row's grip or with the
   *  arrow keys on it. */
  reorderable?: boolean;
  /** Called with the tracks in their new order after a reorder. */
  onTracksChange?: (tracks: MusicPlayerTrack[]) => void;
  onPlayingChange?: (playing: boolean) => void;
}

const MusicPlayer = forwardRef<HTMLDivElement, MusicPlayerProps>(
  (
    {
      tracks,
      trackId,
      defaultTrackId,
      onTrackChange,
      view: viewProp,
      defaultView = "card",
      onViewChange,
      panel: panelProp,
      defaultPanel = "queue",
      onPanelChange,
      defaultVolume = 0.8,
      defaultShuffle = false,
      defaultRepeat = "off",
      likeable = true,
      defaultLiked,
      onLikedChange,
      reorderable = true,
      onTracksChange,
      onPlayingChange,
      className,
      style,
      onKeyDown: onKeyDownProp,
      ...props
    },
    ref
  ) => {
    const shape = useShape();
    const icons = useIcons();
    const substrate = useSurface();
    const surface = Math.min(substrate + 1, 8);
    const reduceMotion = useReducedMotion() ?? false;

    const rootRef = useRef<HTMLDivElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    const coverRef = useRef<HTMLDivElement>(null);
    const expandRef = useRef<HTMLButtonElement>(null);

    // ── Queue and current track ──────────────────────────────────────────
    const ids = useMemo(() => tracks.map((t) => t.id), [tracks]);
    const byId = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
    const [orderState, setOrderState] = useState<readonly string[]>(ids);
    const order = useMemo(() => reconcileOrder(orderState, ids), [orderState, ids]);
    const queue = useMemo(
      () => order.map((id) => byId.get(id)).filter((t): t is MusicPlayerTrack => t !== undefined),
      [order, byId]
    );

    const [currentState, setCurrentState] = useState(defaultTrackId ?? ids[0] ?? "");
    const requestedId = trackId ?? currentState;
    const track = byId.get(requestedId) ?? queue[0];
    const currentId = track?.id ?? "";

    const [direction, setDirection] = useState<1 | -1>(1);
    const [playing, setPlayingState] = useState(false);
    const [buffering, setBuffering] = useState(false);
    const [failedId, setFailedId] = useState<string | null>(null);
    const [measured, setMeasured] = useState<Readonly<Record<string, number>>>({});
    const [volume, setVolumeState] = useState(() => clamp(defaultVolume, 0, 1));
    const [muted, setMuted] = useState(false);
    const [shuffle, setShuffle] = useState(defaultShuffle);
    const [repeat, setRepeat] = useState<MusicPlayerRepeat>(defaultRepeat);
    const [liked, setLiked] = useState<ReadonlySet<string>>(() => new Set(defaultLiked));
    const [scrubTime, setScrubTime] = useState<number | null>(null);
    const time = useMotionValue(0);

    const duration = (track && (measured[track.id] ?? track.duration)) || 0;

    // What Play was last asked for, for the callbacks that outlive a render:
    // the audio element's events and the system's media keys.
    const wantPlay = useRef(false);
    const pendingSeek = useRef<number | null>(null);
    const history = useRef<string[]>([]);
    const played = useRef<Set<string>>(new Set());
    const live = useRef({ order, currentId, shuffle, repeat, volume, muted, duration });
    useIsoLayoutEffect(() => {
      live.current = { order, currentId, shuffle, repeat, volume, muted, duration };
    });

    const setPlaying = useCallback(
      (next: boolean) => {
        wantPlay.current = next;
        setPlayingState((prev) => {
          if (prev !== next) onPlayingChange?.(next);
          return next;
        });
      },
      [onPlayingChange]
    );

    const startAudio = useCallback(() => {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.readyState < 3) setBuffering(true);
      let attempt: Promise<void> | undefined;
      try {
        attempt = audio.play() as Promise<void> | undefined;
      } catch {
        attempt = undefined;
      }
      // A play() the browser refuses (no user gesture yet) settles the
      // button back to Play. One cut short by the next track is not a
      // refusal.
      attempt?.catch?.((error: unknown) => {
        if ((error as { name?: string } | null)?.name === "AbortError") return;
        setBuffering(false);
        setPlaying(false);
      });
    }, [setPlaying]);

    /** Switches track. `keepPlaying` starts it; otherwise it waits at 0:00. */
    const load = useCallback(
      (id: string, keepPlaying: boolean, dir: 1 | -1) => {
        const next = byId.get(id);
        if (!next) return;
        pendingSeek.current = null;
        setDirection(dir);
        setFailedId(null);
        setBuffering(false);
        time.set(0);
        if (id === live.current.currentId) {
          // The same track again (repeat one, a queue of 1): rewind it.
          const audio = audioRef.current;
          if (audio) {
            try {
              audio.currentTime = 0;
            } catch {
              // Not seekable yet.
            }
          }
          setPlaying(keepPlaying);
          if (keepPlaying) startAudio();
          else audioRef.current?.pause();
          return;
        }
        setPlaying(keepPlaying);
        setCurrentState(id);
        onTrackChange?.(next);
      },
      [byId, onTrackChange, setPlaying, startAudio, time]
    );

    // A new track's file: the element takes the new src with the render,
    // then plays if Play is what was last asked for.
    const loadedId = useRef(currentId);
    useEffect(() => {
      if (loadedId.current === currentId) return;
      loadedId.current = currentId;
      time.set(0);
      if (wantPlay.current) startAudio();
    }, [currentId, startAudio, time]);

    const advance = useCallback(
      (auto: boolean) => {
        const s = live.current;
        played.current.add(s.currentId);
        const nextId = pickNext({
          order: s.order,
          currentId: s.currentId,
          shuffle: s.shuffle,
          repeat: s.repeat,
          played: played.current,
          auto,
        });
        if (nextId === null) {
          // The queue played out: rest on the first track, ready to start
          // over.
          played.current.clear();
          history.current = [];
          load(s.order[0], false, 1);
          return;
        }
        if (played.current.size >= s.order.length) played.current.clear();
        if (nextId !== s.currentId) history.current.push(s.currentId);
        load(nextId, auto ? true : wantPlay.current, 1);
      },
      [load]
    );

    const play = useCallback(() => {
      const audio = audioRef.current;
      if (audio && audio.ended) {
        try {
          audio.currentTime = 0;
        } catch {
          // Not seekable yet.
        }
      }
      setPlaying(true);
      startAudio();
    }, [setPlaying, startAudio]);

    const pause = useCallback(() => {
      setPlaying(false);
      setBuffering(false);
      audioRef.current?.pause();
    }, [setPlaying]);

    const toggle = useCallback(() => {
      if (wantPlay.current) pause();
      else play();
    }, [pause, play]);

    const seek = useCallback(
      (to: number) => {
        const audio = audioRef.current;
        const target = clamp(to, 0, live.current.duration || to);
        time.set(target);
        if (!audio) return;
        // Before the file has reported its length there is nothing to seek
        // in: the position is kept and applied once it has.
        if (audio.readyState < 1) {
          pendingSeek.current = target;
          return;
        }
        try {
          audio.currentTime = target;
        } catch {
          pendingSeek.current = target;
        }
      },
      [time]
    );

    const seekBy = useCallback((delta: number) => seek(time.get() + delta), [seek, time]);

    const next = useCallback(() => advance(false), [advance]);

    const previous = useCallback(() => {
      const s = live.current;
      if (time.get() > RESTART_AFTER) {
        seek(0);
        return;
      }
      const id = pickPrevious(s.order, s.currentId, history.current);
      if (history.current[history.current.length - 1] === id) history.current.pop();
      load(id, wantPlay.current, -1);
    }, [load, seek, time]);

    const setVolume = useCallback((value: number) => {
      setVolumeState(clamp(value, 0, 1));
      setMuted(false);
    }, []);

    const toggleMute = useCallback(() => {
      const s = live.current;
      // Unmuting a volume of 0 would stay silent: it comes back at half.
      if (!s.muted && s.volume === 0) {
        setVolumeState(0.5);
        return;
      }
      setMuted(!s.muted);
    }, []);

    useEffect(() => {
      const audio = audioRef.current;
      // Squared, so the slider's halfway point sounds about half as loud.
      if (audio) audio.volume = muted ? 0 : volume * volume;
    }, [volume, muted, currentId]);

    const toggleShuffle = useCallback(() => {
      played.current.clear();
      setShuffle((v) => !v);
    }, []);

    const cycleRepeat = useCallback(() => {
      setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"));
    }, []);

    const toggleLike = useCallback(() => {
      const id = live.current.currentId;
      if (!id) return;
      setLiked((prev) => {
        const nextSet = new Set(prev);
        if (nextSet.has(id)) nextSet.delete(id);
        else nextSet.add(id);
        onLikedChange?.([...nextSet]);
        return nextSet;
      });
    }, [onLikedChange]);

    const reorder = useCallback(
      (nextIds: string[]) => {
        setOrderState(nextIds);
        onTracksChange?.(
          nextIds.map((id) => byId.get(id)).filter((t): t is MusicPlayerTrack => t !== undefined)
        );
      },
      [byId, onTracksChange]
    );

    // While it plays, the position follows the audio clock once a frame.
    useEffect(() => {
      if (!playing) return;
      let frame = 0;
      const loop = () => {
        const audio = audioRef.current;
        if (audio && pendingSeek.current === null && !audio.seeking) time.set(audio.currentTime);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(frame);
    }, [playing, time]);

    // The system's media controls: the keyboard's play and skip keys, a
    // headset's buttons, the lock screen.
    useEffect(() => {
      if (!track || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
      const session = navigator.mediaSession;
      if (typeof MediaMetadata !== "undefined") {
        session.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist ?? "",
          artwork: track.cover ? [{ src: track.cover }] : [],
        });
      }
      const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
        ["play", () => play()],
        ["pause", () => pause()],
        ["nexttrack", () => next()],
        ["previoustrack", () => previous()],
        ["seekto", (d) => d.seekTime != null && seek(d.seekTime)],
        ["seekbackward", (d) => seekBy(-(d.seekOffset ?? 10))],
        ["seekforward", (d) => seekBy(d.seekOffset ?? 10)],
      ];
      for (const [action, handler] of handlers) {
        try {
          session.setActionHandler(action, handler);
        } catch {
          // This browser does not know the action.
        }
      }
      return () => {
        for (const [action] of handlers) {
          try {
            session.setActionHandler(action, null);
          } catch {
            // Same.
          }
        }
      };
    }, [track, play, pause, next, previous, seek, seekBy]);

    // ── View and panel ───────────────────────────────────────────────────
    const hasQueue = tracks.length > 1;
    const hasLyrics = useMemo(() => tracks.some((t) => (t.lyrics?.length ?? 0) > 0), [tracks]);
    const hasPanel = hasQueue || hasLyrics;

    const [viewState, setViewState] = useState<MusicPlayerView>(defaultView);
    const requestedView = viewProp ?? viewState;
    // Nothing to put in the panel: `full` is the card.
    const view: MusicPlayerView = requestedView === "full" && !hasPanel ? "card" : requestedView;
    const [panelState, setPanelState] = useState<MusicPlayerPanel>(defaultPanel);
    const requestedPanel = panelProp ?? panelState;
    const panel: MusicPlayerPanel =
      requestedPanel === "lyrics" && !hasLyrics
        ? "queue"
        : requestedPanel === "queue" && !hasQueue
          ? "lyrics"
          : requestedPanel;

    const mini = view === "mini";
    const full = view === "full";

    // The panel sits beside the card where the player's container has room
    // for both, and under it where it has not (a phone, a narrow column).
    const [stacked, setStacked] = useState(false);
    useIsoLayoutEffect(() => {
      const parent = rootRef.current?.parentElement;
      if (!parent) return;
      const measure = () => {
        const computed = getComputedStyle(parent);
        const room =
          parent.clientWidth -
          (parseFloat(computed.paddingLeft) || 0) -
          (parseFloat(computed.paddingRight) || 0);
        setStacked(room < SIDE_BY_SIDE);
      };
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(parent);
      return () => observer.disconnect();
    }, []);

    const hadFocus = useRef(false);
    const setView = useCallback(
      (nextView: MusicPlayerView) => {
        hadFocus.current = rootRef.current?.contains(document.activeElement) ?? false;
        setViewState(nextView);
        onViewChange?.(nextView);
      },
      [onViewChange]
    );

    const setPanel = useCallback(
      (nextPanel: MusicPlayerPanel) => {
        hadFocus.current = rootRef.current?.contains(document.activeElement) ?? false;
        setPanelState(nextPanel);
        onPanelChange?.(nextPanel);
      },
      [onPanelChange]
    );

    // A view or tab change can remove the control that had focus (the
    // button that asked for it, a row of the tab that closed). Focus then
    // stays in the player, so the keys keep working.
    useEffect(() => {
      if (!hadFocus.current) return;
      hadFocus.current = false;
      const root = rootRef.current;
      if (!root) return;
      // A part that is leaving stays in the page while it fades out, and
      // would take focus with it when it goes.
      const active = document.activeElement;
      const leaving =
        (view !== "full" && active?.closest("[data-music-player-part='panel']")) ||
        (view === "mini" && active?.closest("[data-music-player-part='extra']")) ||
        // The tab that closed is hidden, not removed.
        active?.closest("[hidden]");
      if (root.contains(active) && !leaving) return;
      (view === "mini" ? expandRef.current : root)?.focus({ preventScroll: true });
    }, [view, panel]);

    const togglePanel = useCallback(
      (which: MusicPlayerPanel) => {
        if (which === "queue" ? !hasQueue : !hasLyrics) return;
        if (view === "full" && panel === which) {
          setView("card");
          return;
        }
        setPanel(which);
        setView("full");
      },
      [hasLyrics, hasQueue, panel, setPanel, setView, view]
    );

    // ── A picked track's cover flies from its row to the player's cover,
    //    so the eye sees which row became what is playing. ────────────────
    const [flight, setFlight] = useState<{
      id: string;
      src: string;
      from: { x: number; y: number; scale: number };
      to: { x: number; y: number; size: number };
    } | null>(null);

    const onPick = useCallback(
      (picked: MusicPlayerTrack, thumb: HTMLElement | null) => {
        const s = live.current;
        if (picked.id === s.currentId) {
          toggle();
          return;
        }
        const root = rootRef.current?.getBoundingClientRect();
        const to = coverRef.current?.getBoundingClientRect();
        const from = thumb?.getBoundingClientRect();
        if (!reduceMotion && picked.cover && root && to && from && to.width > 0) {
          setFlight({
            id: picked.id,
            src: picked.cover,
            from: { x: from.left - root.left, y: from.top - root.top, scale: from.width / to.width },
            to: { x: to.left - root.left, y: to.top - root.top, size: to.width },
          });
        }
        history.current.push(s.currentId);
        played.current.add(s.currentId);
        load(picked.id, true, s.order.indexOf(picked.id) >= s.order.indexOf(s.currentId) ? 1 : -1);
      },
      [load, reduceMotion, toggle]
    );

    // ── Keys ─────────────────────────────────────────────────────────────
    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
      onKeyDownProp?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable='true']")) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // A focused control keeps the keys it already uses: Space presses a
      // button, arrows move a slider, a tab or a queue row.
      const ownsSpace = target.closest("button, a, [role='slider'], [role='tab']") !== null;
      const ownsArrows =
        target.closest(
          "[role='slider'], [role='tablist'], [data-music-player-reorder], [data-music-player-scroll]"
        ) !== null;

      const run = (action: () => void) => {
        e.preventDefault();
        action();
      };

      if (key === " " && !ownsSpace) return run(toggle);
      if (key === "k") return run(toggle);
      if (e.shiftKey && key === "ArrowRight") return run(next);
      if (e.shiftKey && key === "ArrowLeft") return run(previous);
      if (e.shiftKey) return;
      if (!ownsArrows) {
        if (key === "ArrowRight") return run(() => seekBy(5));
        if (key === "ArrowLeft") return run(() => seekBy(-5));
        if (key === "ArrowUp") return run(() => setVolume(volume + 0.05));
        if (key === "ArrowDown") return run(() => setVolume(volume - 0.05));
      }
      if (key === "m") return run(toggleMute);
      if (key === "h" && likeable) return run(toggleLike);
      if (key === "s" && hasQueue) return run(toggleShuffle);
      if (key === "r") return run(cycleRepeat);
      if (key === "q") return run(() => togglePanel("queue"));
      if (key === "l") return run(() => togglePanel("lyrics"));
      if (key === "Escape" && view !== "mini") return run(() => setView(full ? "card" : "mini"));
    };

    if (!track) return null;

    // Concentric corners: the cover's radius is the shell's minus the
    // padding between them, in every shape.
    const pad = mini ? 8 : 12;
    const shell =
      shape.variant === "sharp" ? 1 : shape.variant === "pill" ? (mini ? 28 : 32) : mini ? 16 : 20;
    const coverRadius = Math.max(1, shell - pad);
    const isLiked = liked.has(track.id);
    const Play = icons.play;
    const Pause = icons.pause;
    const Skip = icons["skip-forward"];
    const Heart = icons.heart;
    const List = icons.menu;
    const Words = icons["message-circle"];
    const Minimize = icons.minimize;
    const Loader = icons.loader;
    const waiting = playing && buffering;
    const repeatLabel = repeat === "off" ? "Repeat" : repeat === "all" ? "Repeat all" : "Repeat 1";
    const panelIndex = panel === "queue" ? 0 : 1;

    return (
      <SurfaceProvider value={surface}>
        <motion.div
          aria-label="Music player"
          {...(props as object)}
          ref={mergeRefs(ref, rootRef)}
          layout
          transition={MORPH}
          role="region"
          tabIndex={-1}
          data-keyboard-scope=""
          data-slot="music-player"
          data-view={view}
          onKeyDown={onKeyDown}
          style={{ ...style, borderRadius: shell }}
          className={cn(
            "relative flex w-fit max-w-full overflow-hidden outline-none",
            stacked && "flex-col",
            surfaceClasses(surface, Math.min(surface + 2, 8)),
            className
          )}
        >
          <audio
            ref={audioRef}
            src={track.src}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const audio = e.currentTarget;
              if (Number.isFinite(audio.duration) && audio.duration > 0) {
                setMeasured((prev) =>
                  prev[track.id] === audio.duration ? prev : { ...prev, [track.id]: audio.duration }
                );
              }
              if (pendingSeek.current !== null) {
                audio.currentTime = pendingSeek.current;
                pendingSeek.current = null;
              }
            }}
            onTimeUpdate={(e) => {
              if (pendingSeek.current === null) time.set(e.currentTarget.currentTime);
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onCanPlay={() => setBuffering(false)}
            // Started or stopped from outside: a media key, a headset, the
            // lock screen.
            onPlay={() => setPlaying(true)}
            onPause={(e) => {
              // The end of a track pauses too, and `ended` decides what
              // follows.
              if (!e.currentTarget.ended && wantPlay.current && !e.currentTarget.seeking) {
                setPlaying(false);
              }
            }}
            onEnded={() => advance(true)}
            onError={() => {
              setBuffering(false);
              setPlaying(false);
              setFailedId(track.id);
            }}
          />

          <div
            className={cn(
              // Clipped, so the cover's glow stays on the card's side of
              // the panel's hairline.
              "relative flex min-w-0 shrink-0 overflow-hidden",
              mini
                ? "w-[320px] max-w-full items-center gap-3 p-2"
                : "w-[352px] max-w-full flex-col p-3"
            )}
          >
            {/* The cover's own light: a blurred copy under it, so the card
                takes a little of each track's color. */}
            <AnimatePresence initial={false}>
              {!mini && track.cover && (
                <motion.img
                  key={track.id}
                  aria-hidden
                  alt=""
                  src={track.cover}
                  draggable={false}
                  className="pointer-events-none absolute inset-x-6 top-6 aspect-square w-[calc(100%-48px)] blur-2xl saturate-150"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.5, transition: spring.slow }}
                  exit={{ opacity: 0, transition: spring.slow.exit }}
                />
              )}
            </AnimatePresence>

            <motion.div
              ref={coverRef}
              layout
              transition={MORPH}
              style={{ borderRadius: coverRadius }}
              className={cn(
                "relative shrink-0 overflow-hidden bg-hover",
                mini ? "size-10" : "aspect-square w-full"
              )}
            >
              {/* Under a flying cover the swap is a plain fade: one cover in
                  motion at a time. */}
              <AnimatePresence initial={false} custom={flight ? 0 : direction}>
                {track.cover && (
                  <motion.img
                    key={track.id}
                    alt=""
                    src={track.cover}
                    draggable={false}
                    custom={flight ? 0 : direction}
                    variants={{
                      enter: (dir: number) => ({ opacity: 0, x: `${dir * 12}%`, scale: 1.04 }),
                      center: { opacity: 1, x: "0%", scale: 1 },
                      exit: (dir: number) => ({
                        opacity: 0,
                        x: `${dir * -12}%`,
                        transition: spring.slow.exit,
                      }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={spring.slow}
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
              </AnimatePresence>
            </motion.div>

            <motion.div
              layout="position"
              transition={MORPH}
              className={cn(
                "relative flex min-w-0 flex-1 items-center gap-2",
                !mini && "mt-3 w-full flex-none"
              )}
            >
              <div className="grid min-w-0 flex-1">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={track.id}
                    className="col-start-1 row-start-1 min-w-0"
                    initial={{ opacity: 0, filter: "blur(4px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)", transition: spring.moderate }}
                    exit={{ opacity: 0, filter: "blur(4px)", transition: spring.moderate.exit }}
                  >
                    <div
                      className={cn("truncate text-foreground", typeClass(mini ? "body" : "title"))}
                      style={{ fontVariationSettings: fontWeights.semibold }}
                    >
                      {track.title}
                    </div>
                    {track.artist && (
                      <div
                        className={cn(
                          "truncate text-muted-foreground",
                          typeClass(mini ? "caption" : "body")
                        )}
                      >
                        {track.artist}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
              <Appear show={!mini && likeable}>
                <Tooltip content={isLiked ? "Unlike" : "Like"} shortcut="H">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Like"
                    aria-pressed={isLiked}
                    onClick={toggleLike}
                    className={isLiked ? "text-foreground" : undefined}
                  >
                    <Heart
                      size={16}
                      className={cn(
                        "transition-[fill] duration-80",
                        isLiked ? "fill-current" : "fill-transparent"
                      )}
                    />
                  </Button>
                </Tooltip>
              </Appear>
            </motion.div>

            {/* Mini: the cover and the title are one large button that opens
                the card. It lies over them, so they stay the same elements. */}
            {mini && (
              <button
                ref={expandRef}
                type="button"
                aria-label={`Open player, ${track.title}${track.artist ? ` by ${track.artist}` : ""}`}
                onClick={() => setView("card")}
                className={cn(
                  "absolute inset-y-0 left-0 cursor-pointer focus-visible:ring-inset",
                  hasQueue ? "right-[88px]" : "right-[52px]",
                  FOCUS_RING
                )}
                style={{ borderRadius: shell }}
              />
            )}

            <AnimatePresence initial={false} mode="popLayout">
              {!mini && (
                <motion.div
                  key="scrubber"
                  data-music-player-part="extra"
                  className="relative mt-3 w-full"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: spring.slow }}
                  exit={{ opacity: 0, transition: spring.fast.exit }}
                >
                  <MusicPlayerScrubber
                    aria-label={`Seek in ${track.title}`}
                    time={time}
                    duration={duration}
                    peaks={track.peaks}
                    onSeek={seek}
                    onScrub={setScrubTime}
                  />
                  <Clock time={time} duration={duration} held={scrubTime} />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              layout
              transition={MORPH}
              className={cn(
                "relative flex shrink-0 items-center",
                mini ? "gap-1" : "mt-1 w-full justify-center gap-6"
              )}
            >
              <Appear show={!mini && hasQueue} layout>
                <Tooltip content="Previous" shortcut={["⇧", "←"]}>
                  <Button variant="ghost" size="icon" aria-label="Previous track" onClick={previous}>
                    {/* The skip glyph, mirrored: one drawing for both ways. */}
                    <Skip size={16} className="-scale-x-100 fill-current" />
                  </Button>
                </Tooltip>
              </Appear>
              <motion.div layout transition={MORPH} className="flex">
                <Tooltip content={playing ? "Pause" : "Play"} shortcut="Space">
                  <Button
                    variant={mini ? "ghost" : "primary"}
                    size="icon"
                    aria-label={playing ? "Pause" : "Play"}
                    aria-busy={waiting || undefined}
                    onClick={toggle}
                    className={cn(mini ? "text-foreground" : "size-11")}
                  >
                    <span className="grid size-4">
                      <motion.span
                        className="col-start-1 row-start-1 flex"
                        initial={false}
                        animate={!playing ? GLYPH_SHOWN : GLYPH_HIDDEN}
                        transition={!playing ? GLYPH_ENTER : GLYPH_LEAVE}
                      >
                        {/* Nudged 1px right: a triangle's weight sits left of
                            its box, so centered it looks off-center. */}
                        <Play size={16} className="translate-x-px fill-current" />
                      </motion.span>
                      <motion.span
                        className="col-start-1 row-start-1 flex"
                        initial={false}
                        animate={playing && !waiting ? GLYPH_SHOWN : GLYPH_HIDDEN}
                        transition={playing && !waiting ? GLYPH_ENTER : GLYPH_LEAVE}
                      >
                        <Pause size={16} className="fill-current" />
                      </motion.span>
                      {/* Waiting on the network: the glyph gives way to a
                          spinner, and the button still pauses. */}
                      <motion.span
                        className="col-start-1 row-start-1 flex"
                        initial={false}
                        animate={waiting ? GLYPH_SHOWN : GLYPH_HIDDEN}
                        transition={waiting ? GLYPH_ENTER : GLYPH_LEAVE}
                      >
                        <Loader size={16} className={waiting ? "animate-spin" : undefined} />
                      </motion.span>
                    </span>
                  </Button>
                </Tooltip>
              </motion.div>
              {hasQueue && (
                <motion.div layout transition={MORPH} className="flex">
                  <Tooltip content="Next" shortcut={["⇧", "→"]}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Next track"
                      onClick={next}
                      className={mini ? "text-foreground" : undefined}
                    >
                      <Skip size={16} className="fill-current" />
                    </Button>
                  </Tooltip>
                </motion.div>
              )}
            </motion.div>

            <AnimatePresence initial={false} mode="popLayout">
              {!mini && (
                <motion.div
                  key="footer"
                  data-music-player-part="extra"
                  className="relative mt-1 flex w-full items-center gap-1"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: spring.slow }}
                  exit={{ opacity: 0, transition: spring.fast.exit }}
                >
                  <Slider
                    size="compact"
                    label="Volume"
                    value={muted ? 0 : Math.round(volume * 100)}
                    onChange={(v) => setVolume((v as number) / 100)}
                    min={0}
                    max={100}
                    step={1}
                    showValue={false}
                    className="w-28"
                  />
                  <span className="flex-1" />
                  {hasLyrics && (
                    <Tooltip content="Lyrics" shortcut="L">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Lyrics"
                        aria-pressed={full && panel === "lyrics"}
                        active={full && panel === "lyrics"}
                        onClick={() => togglePanel("lyrics")}
                      >
                        <Words size={16} />
                      </Button>
                    </Tooltip>
                  )}
                  {hasQueue && (
                    <Tooltip content="Queue" shortcut="Q">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Queue"
                        aria-pressed={full && panel === "queue"}
                        active={full && panel === "queue"}
                        onClick={() => togglePanel("queue")}
                      >
                        <List size={16} />
                      </Button>
                    </Tooltip>
                  )}
                  <Tooltip content="Minimize" shortcut="Esc">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Minimize player"
                      onClick={() => setView("mini")}
                    >
                      <Minimize size={16} />
                    </Button>
                  </Tooltip>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence initial={false} mode="popLayout">
            {full && (
              <motion.div
                key="panel"
                data-music-player-part="panel"
                className={cn(
                  "relative shrink-0 border-border",
                  stacked ? "h-[360px] w-full border-t" : "w-[340px] border-l"
                )}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: spring.slow }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
              >
                <div className="absolute inset-0 flex flex-col p-3">
                  {hasQueue && hasLyrics && (
                    <Tabs
                      idPrefix="music-player"
                      selectedIndex={panelIndex}
                      onSelect={(i) => setPanel(i === 0 ? "queue" : "lyrics")}
                      aria-label="Queue and lyrics"
                      className="mb-2"
                    >
                      <TabsItem index={0} label="Queue" />
                      <TabsItem index={1} label="Lyrics" />
                    </Tabs>
                  )}
                  {hasQueue && (
                    <TabsPanel
                      index={0}
                      selectedIndex={panelIndex}
                      idPrefix="music-player"
                      className="flex min-h-0 flex-1 flex-col"
                    >
                      <div
                        data-music-player-scroll=""
                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
                      >
                        <Queue
                          tracks={queue}
                          currentId={track.id}
                          playing={playing}
                          reorderable={reorderable}
                          durationOf={(t) => measured[t.id] ?? t.duration}
                          onPick={onPick}
                          onReorder={reorder}
                        />
                      </div>
                      {/* How the queue plays, in words: no glyph says
                          "repeat one" as plainly. */}
                      <div className="mt-2 flex shrink-0 items-center justify-between">
                        <Button
                          variant="ghost"
                          size="compact"
                          aria-pressed={shuffle}
                          active={shuffle}
                          onClick={toggleShuffle}
                          shortcut="S"
                        >
                          Shuffle
                        </Button>
                        <Button
                          variant="ghost"
                          size="compact"
                          aria-label={
                            repeat === "off"
                              ? "Repeat: off"
                              : repeat === "all"
                                ? "Repeat: queue"
                                : "Repeat: this track"
                          }
                          active={repeat !== "off"}
                          onClick={cycleRepeat}
                          shortcut="R"
                        >
                          {/* The widest label holds the width, so cycling
                              never moves the button's edge. */}
                          <span className="inline-grid text-left">
                            <span aria-hidden className="invisible col-start-1 row-start-1">
                              Repeat all
                            </span>
                            <span className="col-start-1 row-start-1">{repeatLabel}</span>
                          </span>
                        </Button>
                      </div>
                    </TabsPanel>
                  )}
                  {hasLyrics && (
                    <TabsPanel
                      index={1}
                      selectedIndex={panelIndex}
                      idPrefix="music-player"
                      className="flex min-h-0 flex-1 flex-col"
                    >
                      <Lyrics
                        track={track}
                        time={time}
                        onSeek={(to) => {
                          seek(to);
                          if (!wantPlay.current) play();
                        }}
                      />
                    </TabsPanel>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {flight && (
              <motion.img
                key={flight.id}
                aria-hidden
                alt=""
                src={flight.src}
                draggable={false}
                className="pointer-events-none absolute left-0 top-0 z-20 origin-top-left object-cover"
                style={{ width: flight.to.size, height: flight.to.size, borderRadius: coverRadius }}
                initial={flight.from}
                animate={{ x: flight.to.x, y: flight.to.y, scale: 1 }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
                transition={spring.slow}
                onAnimationComplete={() => setFlight(null)}
              />
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {mini && <Hairline key="hairline" time={time} duration={duration} />}
          </AnimatePresence>

          <span className="sr-only" aria-live="polite">
            {failedId === track.id
              ? `${track.title} cannot be played`
              : playing
                ? `Playing ${track.title}${track.artist ? ` by ${track.artist}` : ""}`
                : ""}
          </span>
        </motion.div>
      </SurfaceProvider>
    );
  }
);
MusicPlayer.displayName = "MusicPlayer";

export {
  MusicPlayer,
  MusicPlayerScrubber,
  // The rules, for the unit tests.
  activeLine,
  formatTime,
  moveItem,
  pickNext,
  pickPrevious,
  reconcileOrder,
  resamplePeaks,
  scrubRate,
  spokenTime,
  swell,
};
export type {
  MusicPlayerLyric,
  MusicPlayerPanel,
  MusicPlayerProps,
  MusicPlayerRepeat,
  MusicPlayerScrubberProps,
  MusicPlayerTrack,
  MusicPlayerView,
};
export default MusicPlayer;
