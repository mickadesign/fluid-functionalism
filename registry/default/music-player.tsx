"use client";

import {
  createContext,
  createElement,
  Fragment,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  PresenceContext,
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
import { typeClass, useSize, type SizeVariant } from "@/lib/size-context";
import { useIcons } from "@/lib/icon-context";
import { surfaceClasses } from "@/lib/surface-classes";
import { SurfaceProvider, useSurface } from "@/lib/surface-context";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { Button } from "@/components/ui/button";
import { Slider } from "@/registry/radix/slider";
import { Tooltip, TooltipGroup, TooltipPortalContainer } from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// A music player in 3 sizes. `mini` is a bar: cover, title, previous, play,
// next. `compact` adds the like, shuffle, repeat and a line to seek on.
// `card` adds the large cover, the waveform and the volume, and its `panel`
// puts the queue or the lyrics where the track's details were. The handle
// along the top edge drags from one size to the next.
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
// C sends the sound to a device, P pops the player out into its own window, Esc steps the view back down.
// ---------------------------------------------------------------------------

type MusicPlayerView = "mini" | "compact" | "card";
type MusicPlayerSaveIcon = "heart" | "star" | "plus";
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

/** Whether the ids 2 lists share come in another order. */
function reordered(before: readonly string[], after: readonly string[]): boolean {
  const [a, b] = [new Set(before), new Set(after)];
  const shared = before.filter((id) => b.has(id));
  return after.filter((id) => a.has(id)).some((id, i) => id !== shared[i]);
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
const LINE_HEIGHT = 20;

/** What the library's size setting changes, beyond the buttons and the text
 *  that already follow it. The compact step takes about a fifth off, so the
 *  3 views keep their proportions. Classes are literal for Tailwind. */
const DENSITY = {
  default: {
    button: "icon" as const,
    icon: 16,
    glyph: "size-4",
    // Previous, Play and Next, outside mini.
    transport: "size-11",
    play: 28,
    playBox: "size-7",
    playSvg: "[&_svg]:h-7 [&_svg]:w-7",
    wave: SCRUBBER_HEIGHT,
    // From a 36px button's edge to its glyph.
    inset: "px-2.5 @max-[351px]/player:px-1.5 @max-[279px]/player:px-1 @max-[243px]/player:px-[2.5px]",
    titleInset: "ml-2.5 @max-[351px]/player:ml-1.5 @max-[279px]/player:ml-1 @max-[243px]/player:ml-[2.5px]",
    // From the card's cover down to the title.
    titleGap: "mt-5",
    // From Next to the Volume button.
    volume: "w-[68px] @max-[351px]/player:w-[52px] @max-[243px]/player:w-9",
    miniPad: 8,
    pad: 12,
    miniShell: "w-[320px] gap-3 p-2 pb-2.5",
    shell: "w-[384px] p-3",
    miniCover: "size-10",
    miniCoverSize: 40,
    compactCover: "size-20",
    compactCoverSize: 80,
    openQueue: "right-[128px]",
    openSingle: "right-[52px]",
    row: "h-[52px]",
    // The window each view asks for in picture in picture. A card is as tall
    // as it is wide (its cover) plus the rest.
    window: { mini: [320, 58], compact: [384, 180], card: [384, 574], wave: 48, row: 48 },
    art: "size-9",
  },
  compact: {
    button: "icon-compact" as const,
    icon: 14,
    glyph: "size-3.5",
    transport: "size-9",
    play: 22,
    playBox: "size-[22px]",
    playSvg: "[&_svg]:h-[22px] [&_svg]:w-[22px]",
    wave: 40,
    inset: "px-[7px] @max-[279px]/player:px-[5px] @max-[243px]/player:px-[3.5px]",
    titleInset: "ml-[7px] @max-[279px]/player:ml-[5px] @max-[243px]/player:ml-[3.5px]",
    titleGap: "mt-4",
    volume: "w-[56px] @max-[279px]/player:w-12 @max-[243px]/player:w-9",
    miniPad: 6,
    pad: 10,
    miniShell: "w-[264px] gap-2 p-1.5 pb-2",
    shell: "w-[320px] p-2.5",
    miniCover: "size-8",
    miniCoverSize: 32,
    compactCover: "size-16",
    compactCoverSize: 64,
    openQueue: "right-[102px]",
    openSingle: "right-[42px]",
    row: "h-11",
    window: { mini: [264, 46], compact: [320, 152], card: [320, 484], wave: 38, row: 40 },
    art: "size-7",
  },
} satisfies Record<SizeVariant, object>;
/** How many buttons the row takes besides Previous, Play and Next. With more,
 *  Volume, Lyrics, the device button and Queue get a row of their own under it. */
const ROW_BUTTONS = 4;

/** With everything on 1 row, a phone has no room for the buttons at full
 *  size. They get narrower with the player, never shorter, so they stay easy
 *  to hit. */
const SIDE_FIT = "@max-[351px]/player:w-7 @max-[279px]/player:w-6 @max-[243px]/player:w-[21px]";
const SIDE_GAP = "gap-0.5 @max-[351px]/player:gap-0";
const TRANSPORT_FIT = "@max-[351px]/player:w-9 @max-[279px]/player:w-8 @max-[243px]/player:w-7";

/** How long a track may wait for its sound before Play shows it, in ms. */
const SPINNER_AFTER = 400;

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
  /** `bars` draws the waveform, `line` 1 thin track for a small player. */
  variant?: "bars" | "line";
}

/**
 * The track as a row of bars. What has played is dark, the rest is faint.
 * The bars keep their shape whether it plays, is hovered or is clicked: only
 * the color moves. A 1px line marks the exact spot under the pointer, with
 * its time above it. Pull the pointer away from the bars during a drag and
 * the same movement covers half, then a quarter of the time.
 *
 * One slider to a keyboard and a screen reader: arrows move 5 seconds, Page
 * Up and Page Down 30, Home and End jump to the ends.
 */
const MusicPlayerScrubber = forwardRef<HTMLDivElement, MusicPlayerScrubberProps>(
  (
    {
      time,
      duration,
      peaks,
      onSeek,
      onScrub,
      variant = "bars",
      className,
      style,
      ...props
    },
    ref
  ) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const bubbleRef = useRef<HTMLSpanElement>(null);
    const reduceMotion = useReducedMotion() ?? false;
    const line = variant === "line";
    const { type, variant: density } = useSize();
    const height = line ? LINE_HEIGHT : DENSITY[density].wave;

    // Pointer x in px from the left edge, how present the hover is (0 to 1),
    // and the time a drag is holding (-1 when there is no drag).
    const hoverX = useMotionValue(0);
    const presence = useMotionValue(0);
    const scrub = useMotionValue(-1);
    // How far the drawn playhead still is from the real one, as a share of
    // the track, and the last share and time drawn.
    const jump = useMotionValue(0);
    const shownShare = useRef(0);
    const lastTime = useRef(0);

    const box = useRef({ width: 0, dpr: 1 });
    // The bars' heights, and the ones they are leaving while a new track's
    // wave comes in. `morph` runs 0 to 1 between the two.
    const bars = useRef<number[]>([]);
    const leaving = useRef<number[]>([]);
    const morph = useMotionValue(1);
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
      ctx.clearRect(0, 0, width, height);

      const list = bars.current;
      const held = scrub.get();
      const at = held >= 0 ? held : time.get();
      const share = duration > 0 ? clamp(at / duration + (held >= 0 ? 0 : jump.get()), 0, 1) : 0;
      shownShare.current = share;
      const playedTo = share * width;
      const strength = presence.get();
      const pointer = hoverX.get();
      const mid = height / 2;

      if (line) {
        // 4px, and 6 under the pointer. The stretch a click would skip turns
        // halfway.
        const h = 4 + (reduceMotion ? 0 : 2 * strength);
        const stretch = (from: number, to: number, color: string, alpha: number) => {
          if (to <= from) return;
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha;
          ctx.fillRect(from, mid - h / 2, to - from, h);
        };
        const { played, rest } = colors.current;
        const back = Math.min(pointer, playedTo);
        const ahead = Math.max(pointer, playedTo);
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(0, mid - h / 2, width, h, h / 2);
        else ctx.rect(0, mid - h / 2, width, h);
        ctx.clip();
        stretch(0, back, played, 1);
        stretch(back, playedTo, played, 1 - 0.4 * strength);
        stretch(playedTo, ahead, rest, 0.42 + 0.3 * strength);
        stretch(ahead, width, rest, 0.42);
        ctx.restore();
        return;
      }

      const old = leaving.current;
      const mix = morph.get();
      // The playhead, counted in bars.
      const front = share * list.length;

      for (let i = 0; i < list.length; i++) {
        const x = i * (BAR + GAP);
        const peak = mix === 1 ? list[i] : (old[i] ?? 0) + (list[i] - (old[i] ?? 0)) * mix;
        // The tallest bar leaves the hover's line room to stand out.
        const h = Math.max(2, peak * height * 0.7);
        // The bar the playhead is in fills by as much as has played of it, so
        // the color flows on without a step.
        const filled = clamp(front - i, 0, 1);
        const bar = (color: string, alpha: number) => {
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, mid - h / 2, BAR, h, 1);
          else ctx.rect(x, mid - h / 2, BAR, h);
          ctx.fill();
        };
        if (filled < 1) bar(colors.current.rest, 0.42 * (1 - filled));
        if (filled > 0) bar(colors.current.played, filled);
      }
      // The pointer's exact time: a 1px line over bars that stay as they are,
      // set on whole pixels so it never blurs.
      if (strength > 0) {
        const x = clamp(Math.round((pointer - 0.5) * dpr) / dpr, 0, width - 1);
        ctx.fillStyle = colors.current.played;
        ctx.globalAlpha = strength;
        ctx.fillRect(x, 0, 1, height);
      }
      ctx.globalAlpha = 1;
    }, [duration, height, hoverX, jump, line, morph, presence, reduceMotion, scrub, time]);

    // A jump (another track, a seek) glides the playhead from where it stands
    // instead of dropping it in its new place.
    useMotionValueEvent(time, "change", (t) => {
      const last = lastTime.current;
      lastTime.current = t;
      if (reduceMotion || duration <= 0 || Math.abs(t - last) < 1.5) return;
      jump.jump(shownShare.current - t / duration);
      animate(jump, 0, { ...spring.slow, bounce: 0 });
    });

    const requestDraw = useCallback(() => {
      if (frame.current === 0) frame.current = requestAnimationFrame(draw);
    }, [draw]);

    useMotionValueEvent(time, "change", requestDraw);
    useMotionValueEvent(hoverX, "change", requestDraw);
    useMotionValueEvent(presence, "change", requestDraw);
    useMotionValueEvent(scrub, "change", requestDraw);
    useMotionValueEvent(morph, "change", requestDraw);
    useMotionValueEvent(jump, "change", requestDraw);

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
        canvas.height = Math.round(height * dpr);
        const count = Math.max(0, Math.floor((width + GAP) / (BAR + GAP)));
        const next = resamplePeaks(peaks ?? [], count);
        const shown = bars.current;
        if (shown.length !== count || reduceMotion) {
          // The first draw, or a resize: nothing to morph from.
          morph.jump(1);
          bars.current = next;
        } else if (next.some((peak, i) => peak !== shown[i])) {
          // Another track: every bar goes from where it stands, mid-morph
          // included, to its new height.
          const mix = morph.get();
          leaving.current = shown.map((peak, i) => {
            const from = leaving.current[i] ?? peak;
            return mix === 1 ? peak : from + (peak - from) * mix;
          });
          bars.current = next;
          morph.jump(0);
          animate(morph, 1, spring.slow);
        }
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
    }, [peaks, draw, height, morph, reduceMotion]);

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
      // Its own document: in picture in picture that is the other window's.
      observer.observe(canvas.ownerDocument.documentElement, {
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
      if (duration <= 0) return;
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
      if (duration <= 0 || e.button !== 0) return;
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

    // Gone in the middle of a drag, such as for a track with no waveform: the
    // time it held is let go.
    const letGo = useRef(onScrub);
    useIsoLayoutEffect(() => {
      letGo.current = onScrub;
    });
    useEffect(
      () => () => {
        if (drag.current) letGo.current?.(null);
      },
      []
    );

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
      if (e.defaultPrevented) return;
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
        tabIndex={0}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-valuenow={0}
        data-slot="music-player-scrubber"
        className={cn(
          "relative w-full cursor-pointer touch-none select-none rounded-[var(--shape-input-radius,8px)]",
          FOCUS_RING,
          className
        )}
        style={{ height, ...style }}
        onPointerEnter={(e) => {
          props.onPointerEnter?.(e);
          if (duration > 0 && e.pointerType === "mouse") show();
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
              type.micro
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
  onPick: (track: MusicPlayerTrack) => void;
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
  onPick: (track: MusicPlayerTrack) => void;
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
  const controls = useDragControls();
  const shape = useShape();
  const icons = useIcons();
  const surface = useSurface();
  const { type, variant: density } = useSize();
  const d = DENSITY[density];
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
        "group/row relative flex items-center",
        d.row,
        shape.item,
        // Lifted off the list while it is dragged, 2 surfaces up.
        dragging && cn("z-10", surfaceClasses(surface + 2, surface + 2))
      )}
    >
      <button
        type="button"
        onClick={() => onPick(track)}
        className={cn(
          "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 pl-2 pr-1 text-left",
          !reorderable && "pr-2",
          shape.item,
          // Inside the row, so the scroll box never crops it.
          FOCUS_RING,
          "focus-visible:ring-inset"
        )}
      >
        <span className={cn("relative shrink-0 overflow-hidden rounded-[4px] bg-hover", d.art)}>
          {/* createElement, not <img>: Next.js's lint asks for next/image there,
              which needs the cover's host in next.config and only works in
              Next. */}
          {track.cover &&
            createElement("img", {
              src: track.cover,
              alt: "",
              draggable: false,
              className: "size-full object-cover",
            })}
          {current && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/45">
              <Levels playing={playing} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          {/* The ghost span holds the row at its semibold width, so the
              title never shifts when its track starts playing. */}
          <span className={cn("grid", type.body)}>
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
            <span className={cn("block truncate text-muted-foreground", type.caption)}>
              {track.artist}
            </span>
          )}
        </span>
        {duration !== undefined && (
          <span className={cn("shrink-0 tabular-nums text-muted-foreground", type.caption)}>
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
  const { type } = useSize();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const holdUntil = useRef(0);
  const scrolling = useRef<ReturnType<typeof animate> | null>(null);
  const placed = useRef<string | null>(null);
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
    // Opened, or on another track: already at its line, no scroll to get there.
    if (reduceMotion || placed.current !== track.id) {
      placed.current = track.id;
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
      <p className={cn("px-3 py-6 text-muted-foreground", type.body)}>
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
      className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-fade"
    >
      <ol aria-label={`Lyrics of ${track.title}`} className="flex flex-col gap-1 px-1 py-[calc(50cqh-23px)]">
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
                // Read from a distance, so 24px (display's compact step) at
                // either size setting. One
                // weight for every line, since a heavier current line would
                // wrap at another word as it lights up.
                "block w-full cursor-pointer text-balance rounded-md px-2 py-2 text-left",
                typeClass("display", "compact"),
                "transition-[color] duration-80",
                FOCUS_RING,
                "focus-visible:ring-inset",
                i === active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
              style={{ fontVariationSettings: fontWeights.semibold }}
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

// The library's icon swap: 2 glyphs in one cell,
// crossfading with a touch of blur and scale. Both are tweens, and the arriving
// one outlasts the leaving one.
const GLYPH_SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };
const GLYPH_HIDDEN = { opacity: 0, scale: 0.6, filter: "blur(4px)" };
const GLYPH_STILL = { opacity: 0, scale: 1, filter: "blur(0px)" };
const GLYPH_ENTER = {
  type: "tween" as const,
  duration: spring.fast.duration,
  ease: "easeOut" as const,
};
const GLYPH_LEAVE = { type: "tween" as const, ...spring.fast.exit, ease: "easeIn" as const };

// Play and Pause make the same swap on slower tiers: at twice an icon's size
// the fast one reads as a cut. The old glyph is gone by the time the new one
// is half in, and the new one lands on the slow spring.
const PLAY_ENTER = {
  type: "tween" as const,
  duration: spring.slow.duration,
  ease: "easeOut" as const,
  scale: spring.slow,
};
const PLAY_LEAVE = { type: "tween" as const, ...spring.moderate.exit, ease: "easeOut" as const };

/** A press squeezes the transport glyphs, and letting go releases it. */
const SQUEEZE =
  "transition-transform duration-160 ease-out [button:active_&]:scale-[0.84] [button:active_&]:duration-80 motion-reduce:transform-none";

/** The skip glyph, after macOS: on a press the one shown slides off in a
 *  blur while the next grows in from the other edge. Next runs right to left, and
 *  Previous is the same drawing mirrored, so it runs left to right. */
function SkipGlyph({ presses, back = false }: { presses: number; back?: boolean }) {
  const Skip = useIcons()["skip-forward"];
  const { icon, glyph } = DENSITY[useSize().variant];
  const still = useReducedMotion() ?? false;
  const move = { type: "spring" as const, duration: 0.36, bounce: 0.18 };
  return (
    <span className={cn("grid", glyph, SQUEEZE)}>
      <span className={cn("grid", back && "-scale-x-100")}>
        <AnimatePresence initial={false}>
          <motion.span
            key={still ? 0 : presses}
            className="col-start-1 row-start-1 flex"
            initial={{ opacity: 0, scale: 0, originX: 1 }}
            animate={{
              opacity: 1,
              scale: 1,
              originX: 1,
              transition: { ...move, opacity: { duration: spring.fast.duration } },
            }}
            exit={{
              opacity: 0,
              x: -10,
              filter: "blur(4px)",
              transition: { duration: spring.slow.duration, ease: "easeOut" },
            }}
          >
            <Skip size={icon} className="fill-current" />
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
}

// The view change rides the slow tier: the whole surface moves.
const MORPH = { layout: spring.slow };

// A fade between 2 tracks: no bounce, or the color would pulse as it lands.
const GLOW = { ...spring.slow, bounce: 0 };
/** Under the whole player the color is the room's light, not a control: it
 *  takes twice the slow tier, so one track's color flows into the next. It
 *  eases out, so it starts with the press. */
const SPREAD_GLOW = {
  type: "tween" as const,
  duration: spring.slow.duration * 2,
  ease: "easeOut" as const,
};
/** How far the spread colors swell while they trade places. */
const SPREAD_SWELL = 1.35;

/** Covers change in place: the new one comes up over the old, which holds
 *  still under it until it is covered, so the square never goes empty and
 *  nothing slides. */
const COVER = {
  enter: { opacity: 0, scale: 1.04, zIndex: 1 },
  center: { opacity: 1, scale: 1, zIndex: 1, transition: { ...spring.slow, bounce: 0 } },
  exit: {
    opacity: 0,
    zIndex: 0,
    transition: { zIndex: { duration: 0 }, opacity: { duration: 0, delay: spring.slow.duration } },
  },
};

// The transport's shared fill is the hover, so each button's own steps aside.
// The press keeps its fill.
const OVERLAY_HOVER =
  "[&:hover:not(:active)>span:first-child]:bg-transparent [&:hover:not(:active)>span:first-child]:shadow-[0_0_0_1px_transparent]";

/** The play triangle, centered by its weight. A triangle balances a third of
 *  the way in from its flat side, and every icon set draws it at its own spot
 *  in the box, so the shift is measured from the drawing instead of fixed. */
function PlayGlyph({ size }: { size: number }) {
  const icons = useIcons();
  const Play = icons.play;
  const { variant } = useShape();
  const ref = useRef<HTMLSpanElement>(null);
  // As a share of the icon's size, so it holds in every view.
  const [shift, setShift] = useState(0.035);
  useIsoLayoutEffect(() => {
    const svg = ref.current?.querySelector("svg");
    const view = svg?.viewBox?.baseVal;
    if (!svg || !view?.width || typeof svg.getBBox !== "function") return;
    const drawn = svg.getBBox();
    if (drawn.width === 0) return;
    const balance = drawn.x + drawn.width / 3;
    setShift((view.x + view.width / 2 - balance) / view.width);
  }, [Play, variant]);
  return (
    <span ref={ref} className="flex" style={{ transform: `translateX(${shift * size}px)` }}>
      <Play size={size} className="fill-current" />
    </span>
  );
}

/** A like wears the app's accent: the icon, the ring, and dots in 3 tints
 *  of it. */
const LIKE_COLOR = "var(--fluid-accent, #6B97FF)";
const LIKE_DOTS = [
  LIKE_COLOR,
  `color-mix(in oklab, ${LIKE_COLOR} 70%, white)`,
  `color-mix(in oklab, ${LIKE_COLOR} 80%, black)`,
];
/** What saving a track looks like, and what its button says. The dots fly off
 *  between a heart's curves, and from the 5 points of a star. */
const SAVE = {
  heart: { on: "Unlike", off: "Like", pairs: 7 },
  star: { on: "Remove from favorites", off: "Favorite", pairs: 5 },
  plus: { on: "Remove from saved", off: "Save", pairs: 7 },
} as const;
/** Past critical on purpose, unlike the shared springs: the icon overshoots
 *  by about a quarter as it lands, which is what makes a like feel like one. */
const LIKE_POP = { type: "spring" as const, stiffness: 500, damping: 18, delay: 0.14 };

/** The save button's icon. Saving plays once: a disc grows out of the middle
 *  and opens into a ring, the icon pops in through it, and pairs of dots fly
 *  off. A heart comes in filled, a star filled and turning a fifth of the way
 *  round, and a plus turns into a check on a tile. Taking it back, or landing
 *  on a track already saved, plays no burst, and neither does reduced motion. */
function SaveGlyph({
  trackId,
  liked,
  variant,
}: {
  trackId: string;
  liked: boolean;
  variant: MusicPlayerSaveIcon;
}) {
  const icons = useIcons();
  const Icon = icons[variant];
  const Check = icons.check;
  const { icon, glyph } = DENSITY[useSize().variant];
  const { variant: shape } = useShape();
  const reduceMotion = useReducedMotion() ?? false;
  // Counts the saves made while this track is on screen; 0 plays nothing.
  const [seen, setSeen] = useState({ trackId, liked, burst: 0 });
  if (seen.trackId !== trackId) setSeen({ trackId, liked, burst: 0 });
  else if (seen.liked !== liked) {
    setSeen({ trackId, liked, burst: liked ? seen.burst + 1 : seen.burst });
  }
  const burst = reduceMotion ? 0 : seen.burst;
  const pairs = SAVE[variant].pairs;
  const hidden = reduceMotion ? GLYPH_STILL : GLYPH_HIDDEN;

  return (
    // The icon lives in an AnimatePresence with initial={false}, which would
    // start the burst at its end. No presence context: it plays from the start.
    <PresenceContext.Provider value={null}>
      <span className={cn("relative grid", glyph)} style={liked ? { color: LIKE_COLOR } : undefined}>
        {variant === "plus" ? (
          // 2 icons trading places. A new track shows its own at once.
          <Fragment key={trackId}>
            <motion.span
              className="col-start-1 row-start-1 flex"
              initial={false}
              animate={liked ? { ...hidden, rotate: reduceMotion ? 0 : 90 } : { ...GLYPH_SHOWN, rotate: 0 }}
              transition={liked ? GLYPH_LEAVE : GLYPH_ENTER}
            >
              <Icon size={icon} />
            </motion.span>
            <motion.span
              // A tile 3px larger than the plus on every side, with the
              // corners the shape setting gives a checkbox. A Button sets the
              // size and the stroke of every svg in it, so the check's own
              // are forced: at 2px it reads on the color.
              className={cn(
                "absolute -inset-[3px] grid place-items-center [&_svg]:!size-[62%] [&_svg]:!stroke-[3.5]",
                shape === "pill" ? "rounded-full" : shape === "sharp" ? "rounded-[1px]" : "rounded-[6px]"
              )}
              style={{ backgroundColor: LIKE_COLOR, color: "#fff" }}
              initial={false}
              animate={liked ? GLYPH_SHOWN : hidden}
              transition={
                liked ? (burst > 0 ? { ...GLYPH_ENTER, scale: LIKE_POP, delay: LIKE_POP.delay } : GLYPH_ENTER) : GLYPH_LEAVE
              }
            >
              <Check size={icon} />
            </motion.span>
          </Fragment>
        ) : (
          <motion.span
            key={`${variant} ${burst}`}
            className="flex"
            initial={burst > 0 ? { scale: 0, rotate: variant === "star" ? -72 : 0 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={LIKE_POP}
          >
            <Icon
              size={icon}
              className={cn("transition-[fill] duration-80", liked ? "fill-current" : "fill-transparent")}
            />
          </motion.span>
        )}
        {liked && burst > 0 && (
          // Drawn from its center and left to overflow: a Button sizes every
          // svg in it to the icon's 16px.
          <svg
            key={`burst-${burst}`}
            aria-hidden
            data-slot="like-burst"
            viewBox="-8 -8 16 16"
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            <motion.circle
              fill="none"
              style={{ stroke: LIKE_COLOR }}
              initial={{ r: 0, strokeWidth: 0 }}
              animate={{ r: [0, 5.5, 12], strokeWidth: [0, 11, 0] }}
              transition={{ duration: 0.36, times: [0, 0.4, 1], ease: "easeOut" }}
            />
            {Array.from({ length: pairs }).flatMap((_, i) =>
              [0, 1].map((twin) => {
                // The second dot of a pair sits a little behind and to the side.
                const angle = (i / pairs) * Math.PI * 2 - Math.PI / 2 + twin * 0.24;
                const [x, y] = [Math.cos(angle), Math.sin(angle)];
                const reach = twin ? 15 : 18;
                return (
                  <motion.circle
                    key={`${i}-${twin}`}
                    style={{ fill: LIKE_DOTS[(i + twin) % LIKE_DOTS.length], stroke: "none" }}
                    initial={{ cx: x * 9, cy: y * 9, r: 0 }}
                    animate={{ cx: x * reach, cy: y * reach, r: [0, twin ? 1.1 : 1.5, 0] }}
                    transition={{
                      duration: 0.55,
                      delay: 0.18,
                      ease: "easeOut",
                      r: { duration: 0.55, delay: 0.18, times: [0, 0.25, 1] },
                    }}
                  />
                );
              })
            )}
          </svg>
        )}
      </span>
    </PresenceContext.Provider>
  );
}

// ─── Picture in picture ───────────────────────────────────────────────────

type PipWindow = Window & typeof globalThis;
interface PipApi {
  requestWindow(options: {
    width: number;
    height: number;
    preferInitialWindowPlacement?: boolean;
  }): Promise<PipWindow>;
}
const pipApi = () => (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture;
const neverChanges = () => () => {};

const hasRemote = () => "remote" in HTMLMediaElement.prototype;

/** Dresses the new window like the page: its style sheets, and the classes
 *  and attributes on <html> and <body> that carry the theme, kept in step.
 *  Resolves once the sheets are in, so the player never shows unstyled. */
async function dressWindow(pip: PipWindow) {
  const doc = pip.document;
  const loads: Promise<unknown>[] = [];
  document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style').forEach((node) => {
    const copy = doc.importNode(node, true);
    if (node.tagName === "LINK") {
      // Absolute, as the window has no address of its own.
      copy.setAttribute("href", (node as HTMLLinkElement).href);
      loads.push(
        new Promise((done) => {
          copy.addEventListener("load", done);
          copy.addEventListener("error", done);
        })
      );
    }
    doc.head.append(copy);
  });
  // The body's own styles are its layout in the page, so only its classes and
  // data attributes come along: fonts and themes are often set there.
  const carries = (el: HTMLElement, name: string) =>
    el === el.ownerDocument.documentElement || name === "class" || name.startsWith("data-");
  const sync = () => {
    for (const [from, to] of [
      [document.documentElement, doc.documentElement],
      [document.body, doc.body],
    ]) {
      for (const { name, value } of from.attributes) {
        if (carries(from, name) && to.getAttribute(name) !== value) to.setAttribute(name, value);
      }
      // A theme can be the absence of a class or an attribute too.
      for (const { name } of [...to.attributes]) {
        if (carries(to, name) && !from.hasAttribute(name)) to.removeAttribute(name);
      }
    }
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, { attributes: true });
  observer.observe(document.body, { attributes: true });
  pip.addEventListener("pagehide", () => observer.disconnect());
  doc.title = "Music player";
  const font = getComputedStyle(document.body);
  doc.body.style.cssText = `margin:0;height:100vh;overflow:hidden;font-family:${font.fontFamily};font-size:${font.fontSize};line-height:${font.lineHeight};-webkit-font-smoothing:antialiased`;
  await Promise.race([Promise.all(loads), new Promise((done) => setTimeout(done, 1000))]);
}

/** A control that only some views have. It scales and fades where it stands.
 *  `inPlace` is for one with a fixed spot in a player that is still growing:
 *  it only fades, once the player has mostly reached its size. */
function Appear({
  show,
  inPlace = false,
  part = "extra",
  className,
  root,
  children,
}: {
  show: boolean;
  inPlace?: boolean;
  /** `large` for what only the card has. */
  part?: "extra" | "large";
  /** Where popLayout writes its rules: the document the player is in. */
  root?: HTMLElement;
  className?: string;
  children: ReactNode;
}) {
  const scale = inPlace ? 1 : 0.6;
  return (
    <AnimatePresence initial={false} mode="popLayout" root={root}>
      {show && (
        <motion.div
          layout={inPlace ? "position" : false}
          transition={MORPH}
          data-music-player-part={part}
          className={cn("relative flex shrink-0", className)}
          initial={{ opacity: 0, scale }}
          animate={{
            opacity: 1,
            scale: 1,
            transition: {
              ...spring.slow,
              ...(inPlace && { bounce: 0, delay: spring.moderate.duration }),
            },
          }}
          exit={{ opacity: 0, scale, transition: spring.fast.exit }}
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
  children,
}: {
  time: MotionValue<number>;
  duration: number;
  held: number | null;
  /** Set between the 2 times, on 1 row. Without it they sit apart. */
  children?: ReactNode;
}) {
  const { type, variant: density } = useSize();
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
      className={cn(
        "flex tabular-nums text-muted-foreground",
        // Inset like the glyphs in the buttons of the row below, so the times
        // line up with Shuffle and Repeat.
        DENSITY[density].inset,
        children ? "items-center gap-2" : "mt-1 justify-between",
        type.caption
      )}
    >
      <span aria-hidden ref={elapsedRef} className={children ? "min-w-7" : undefined}>
        0:00
      </span>
      {children && <div className="min-w-0 flex-1">{children}</div>}
      <span aria-hidden ref={leftRef} className={children ? "min-w-8 text-right" : undefined}>
        -0:00
      </span>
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
  /** `mini` is a bar, `compact` adds shuffle, repeat and a line to seek on,
   *  `card` the large cover, the waveform and the volume. Controlled. */
  view?: MusicPlayerView;
  defaultView?: MusicPlayerView;
  onViewChange?: (view: MusicPlayerView) => void;
  /** What the card opens on: the queue or the lyrics, or `null` for the
   *  cover, the title and the waveform. */
  defaultPanel?: MusicPlayerPanel | null;
  /** Where the cover's color shows. `cover` lights the area around the
   *  cover, `spread` runs it under the whole player, controls included,
   *  and `off` leaves the surface plain. The same in all 3 sizes. */
  glow?: "off" | "cover" | "spread";
  /** Lets the player pop out into its own window that floats over every other
   *  app (P, or the button in the card and compact). Hidden in browsers
   *  without the Document Picture-in-Picture API. */
  pictureInPicture?: boolean;
  /** Lets the listener send the sound to a speaker or a TV (C, or the button
   *  in the card) from the browser's own picker: AirPlay in
   *  Safari, Cast in Chrome. Hidden in browsers without Remote Playback. */
  remotePlayback?: boolean;
  /** The volume's button, slider and keys (the up and down arrows, M). Turn
   *  it off where the app or the device sets the volume. */
  volumeControl?: boolean;
  /** 0 to 1. */
  defaultVolume?: number;
  /** The save button beside the title: a heart to like, a star for a
   *  favorite, or a plus that turns into a check. `false` removes it. */
  saveIcon?: MusicPlayerSaveIcon | false;
  /** Ids of the tracks saved at the start. */
  defaultLiked?: readonly string[];
  onLikedChange?: (ids: string[]) => void;
  /** Lets the queue be reordered, by dragging a row's grip or with the
   *  arrow keys on it. */
  reorderable?: boolean;
  /** Called with the tracks in their new order after a reorder. */
  onTracksChange?: (tracks: MusicPlayerTrack[]) => void;
  onPlayingChange?: (playing: boolean) => void;
}
// ─── Sizes ────────────────────────────────────────────────────────────────

const SIZES: readonly MusicPlayerView[] = ["mini", "compact", "card"];

/** How far the handle is pulled before the player snaps to the next size. */
const SNAP = 48;

/** Where an element's top edge rests, whatever its layout animation is doing:
 *  offsets leave transforms out. */
function restingTop(el: HTMLElement | null) {
  let top = 0;
  for (let node = el; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop;
  return top;
}

/** The point a pull is measured from. After a snap the handle springs off to
 *  its new place, and the pointer may still be on its way there: that stretch
 *  is not a pull, so the point follows it, up to where the handle rests. */
function pullFrom(from: number, y: number, rest: number) {
  if (from < rest) return clamp(y, from, rest);
  return clamp(y, rest, from);
}

type RegisterItem = (index: number, element: HTMLElement | null) => void;
const IconGroupContext = createContext<RegisterItem | undefined>(undefined);

/** Icon buttons side by side: 1 hover fill and 1 tooltip that glide from one
 *  to the next, like Previous, Play and Next. Not positioned, so a button on
 *  its way out holds its place in the player: the fill and the measured
 *  buttons then share the same positioned ancestor, whichever that is. */
function IconGroup({
  place,
  className,
  children,
}: {
  /** Changes when the group moves without changing size. */
  place: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hover = useFluidHover(ref, { axis: "x" });
  const { registerItem, remeasure, handlers } = hover;
  const shape = useShape();
  useEffect(() => remeasure(), [place, remeasure]);
  return (
    <div
      ref={ref}
      data-music-player-group=""
      className={cn("flex items-center", className)}
      onMouseEnter={handlers.onMouseEnter}
      onMouseMove={handlers.onMouseMove}
      onMouseLeave={handlers.onMouseLeave}
      onClick={handlers.onClick}
    >
      <FluidHoverHighlight hover={hover} className={shape.button} />
      <TooltipGroup>
        <IconGroupContext.Provider value={registerItem}>{children}</IconGroupContext.Provider>
      </TooltipGroup>
    </div>
  );
}

interface IconButtonProps extends Omit<HTMLAttributes<HTMLButtonElement>, "children"> {
  /** Its place in the group, from the left. */
  index: number;
  /** The tooltip and the accessible name. */
  label: string;
  /** Another accessible name, for a toggle whose tooltip says the action. */
  name?: string;
  shortcut?: string | string[];
  active?: boolean;
  /** Keeps the tooltip open. */
  tipOpen?: boolean;
  children: ReactNode;
}

/** 1 button of an IconGroup, with its tooltip. */
function IconButton({
  index,
  label,
  name = label,
  shortcut,
  active = false,
  tipOpen,
  children,
  ...props
}: IconButtonProps) {
  const d = DENSITY[useSize().variant];
  const ref = useRef<HTMLButtonElement>(null);
  useRegisterFluidHoverItem(useContext(IconGroupContext), index, ref);
  return (
    <Tooltip content={label} shortcut={shortcut} forceOpen={tipOpen}>
      <Button
        {...props}
        ref={ref}
        variant="ghost"
        size={d.button}
        // The group draws the hover. An active button keeps its own fill.
        className={cn("relative", SIDE_FIT, !active && OVERLAY_HOVER)}
        aria-label={name}
        active={active}
      >
        {children}
      </Button>
    </Tooltip>
  );
}

/** The volume's slider, beside its button. */
function VolumeSlider({
  value,
  onChange,
  open,
  className,
}: {
  /** From 0 to 1, and 0 while muted. */
  value: number;
  onChange: (value: number) => void;
  open: boolean;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className={cn("flex origin-right items-center", className)}
          initial={{ opacity: 0, scaleX: 0.9 }}
          animate={{ opacity: 1, scaleX: 1, transition: spring.fast }}
          exit={{ opacity: 0, scaleX: 0.9, transition: spring.fast.exit }}
        >
          <Slider
            size="compact"
            label="Volume"
            value={Math.round(value * 100)}
            onChange={(v) => onChange((v as number) / 100)}
            min={0}
            max={100}
            step={1}
            showValue={false}
            className="mb-0 w-full"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The card's smallest cover in a window that is short. */
const SMALLEST_COVER = 96;

/** The player the system's media keys control. */
let sessionOwner: object | null = null;

const MusicPlayer = forwardRef<HTMLDivElement, MusicPlayerProps>(
  (
    {
      tracks,
      trackId,
      defaultTrackId,
      onTrackChange,
      view: viewProp,
      defaultView = "card",
      glow = "cover",
      pictureInPicture = true,
      remotePlayback = true,
      onViewChange,
      defaultPanel = null,
      volumeControl = true,
      defaultVolume = 0.8,
      saveIcon = "heart",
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
    const { type, variant: density } = useSize();
    const d = DENSITY[density];
    const shape = useShape();
    const icons = useIcons();
    const substrate = useSurface();
    const surface = Math.min(substrate + 1, 8);

    const rootRef = useRef<HTMLDivElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    const expandRef = useRef<HTMLButtonElement>(null);

    // ── Queue and current track ──────────────────────────────────────────
    const ids = useMemo(() => tracks.map((t) => t.id), [tracks]);
    const byId = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
    const [orderState, setOrderState] = useState<readonly string[]>(ids);
    // `tracks` in another order is a new play order. Only tracks coming or
    // going leaves the listener's own order alone.
    const [seenIds, setSeenIds] = useState(ids);
    if (seenIds !== ids && seenIds.join("\n") !== ids.join("\n")) {
      setSeenIds(ids);
      if (reordered(seenIds, ids)) setOrderState(ids);
    }
    const order = useMemo(() => reconcileOrder(orderState, ids), [orderState, ids]);
    const queue = useMemo(
      () => order.map((id) => byId.get(id)).filter((t): t is MusicPlayerTrack => t !== undefined),
      [order, byId]
    );

    const [currentState, setCurrentState] = useState(defaultTrackId ?? ids[0] ?? "");
    const requestedId = trackId ?? currentState;
    const track = byId.get(requestedId) ?? queue[0];
    const currentId = track?.id ?? "";

    const [playing, setPlayingState] = useState(false);
    const [buffering, setBuffering] = useState(false);
    // Every seek and every new track waits a few milliseconds for its sound.
    // Only a wait long enough to notice turns the button into a spinner.
    const [waiting, setWaiting] = useState(false);
    const stalled = playing && buffering;
    useEffect(() => {
      if (!stalled) return;
      const timer = setTimeout(() => setWaiting(true), SPINNER_AFTER);
      return () => {
        clearTimeout(timer);
        setWaiting(false);
      };
    }, [stalled]);
    const [failedId, setFailedId] = useState<string | null>(null);
    const [measured, setMeasured] = useState<Readonly<Record<string, number>>>({});
    const [volume, setVolumeState] = useState(() => clamp(defaultVolume, 0, 1));
    const [muted, setMuted] = useState(false);
    const [volumeOpen, setVolumeOpen] = useState(false);
    const [shuffle, setShuffle] = useState(false);
    const [repeat, setRepeat] = useState<MusicPlayerRepeat>("off");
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
    const live = useRef({ order, currentId, shuffle, repeat, volume, muted, duration, liked });
    useIsoLayoutEffect(() => {
      live.current = { order, currentId, shuffle, repeat, volume, muted, duration, liked };
    });

    const setPlaying = useCallback(
      (next: boolean) => {
        const changed = wantPlay.current !== next;
        wantPlay.current = next;
        setPlayingState(next);
        if (changed) onPlayingChange?.(next);
      },
      [onPlayingChange]
    );

    const startAudio = useCallback(() => {
      const audio = audioRef.current;
      if (!audio) return;
      setBuffering(audio.readyState < 3);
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
      (id: string, keepPlaying: boolean) => {
        const next = byId.get(id);
        if (!next) return;
        pendingSeek.current = null;
        setFailedId(null);
        // Still playing, the next track carries the wait on, so a spinner
        // already up never blinks between 2 tracks.
        if (!keepPlaying) setBuffering(false);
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
          load(s.order[0], false);
          return;
        }
        if (played.current.size >= s.order.length) played.current.clear();
        if (nextId !== s.currentId) history.current.push(s.currentId);
        load(nextId, auto ? true : wantPlay.current);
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

    // Presses of Next and Previous, which play their glyph's animation. A
    // track that ends by itself presses neither.
    const [nextPresses, setNextPresses] = useState(0);
    const [previousPresses, setPreviousPresses] = useState(0);
    const next = useCallback(() => {
      setNextPresses((n) => n + 1);
      advance(false);
    }, [advance]);

    const previous = useCallback(() => {
      setPreviousPresses((n) => n + 1);
      const s = live.current;
      if (time.get() > RESTART_AFTER) {
        seek(0);
        return;
      }
      const id = pickPrevious(s.order, s.currentId, history.current);
      if (history.current[history.current.length - 1] === id) history.current.pop();
      load(id, wantPlay.current);
    }, [load, seek, time]);

    const setVolume = useCallback((value: number) => {
      setVolumeState(clamp(value, 0, 1));
      setMuted(false);
    }, []);

    // What the keys did, on the Volume button while its slider is closed.
    const [volumeNote, setVolumeNote] = useState("");
    useEffect(() => {
      if (!volumeNote) return;
      const timer = setTimeout(() => setVolumeNote(""), 1000);
      return () => clearTimeout(timer);
    }, [volumeNote]);
    const nudgeVolume = useCallback(
      (by: number) => {
        const to = clamp(live.current.volume + by, 0, 1);
        setVolume(to);
        setVolumeNote(`Volume ${Math.round(to * 100)}%`);
      },
      [setVolume]
    );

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
      const s = live.current;
      if (!s.currentId) return;
      const nextSet = new Set(s.liked);
      if (!nextSet.delete(s.currentId)) nextSet.add(s.currentId);
      s.liked = nextSet;
      setLiked(nextSet);
      onLikedChange?.([...nextSet]);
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
    // headset's buttons, the lock screen. There is 1 set for the page, and it
    // belongs to the player that started last, paused or not.
    const session = useRef({});
    useEffect(() => {
      if (playing) sessionOwner = session.current;
    }, [playing]);
    useEffect(() => {
      const me = session.current;
      if (sessionOwner !== me) return;
      if (!track || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
      const controls = navigator.mediaSession;
      if (typeof MediaMetadata !== "undefined") {
        controls.metadata = new MediaMetadata({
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
          controls.setActionHandler(action, handler);
        } catch {
          // This browser does not know the action.
        }
      }
      return () => {
        // Another player has them now.
        if (sessionOwner !== me) return;
        for (const [action] of handlers) {
          try {
            controls.setActionHandler(action, null);
          } catch {
            // Same.
          }
        }
      };
    }, [playing, track, play, pause, next, previous, seek, seekBy]);
    // After the effect above, whose cleanup needs to still find its owner.
    useEffect(() => {
      const me = session.current;
      return () => {
        if (sessionOwner !== me) return;
        sessionOwner = null;
        if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
      };
    }, []);

    // ── View and panel ───────────────────────────────────────────────────
    const hasQueue = tracks.length > 1;
    const hasLyrics = useMemo(() => tracks.some((t) => (t.lyrics?.length ?? 0) > 0), [tracks]);
    // Shuffle, Repeat and Queue come together. The device button counts even
    // where the browser has none: that is known only after the first paint,
    // and the card would grow then.
    const crowded =
      (hasQueue ? 3 : 0) + [volumeControl, hasLyrics, remotePlayback].filter(Boolean).length >
      ROW_BUTTONS;

    const [viewState, setViewState] = useState<MusicPlayerView>(defaultView);
    const view = viewProp ?? viewState;
    const [requestedPanel, setRequestedPanel] = useState<MusicPlayerPanel | null>(defaultPanel);
    // A track list with nothing for the panel to show keeps the details.
    const panel =
      (requestedPanel === "queue" && hasQueue) || (requestedPanel === "lyrics" && hasLyrics)
        ? requestedPanel
        : null;

    const mini = view === "mini";
    // The panel stays chosen while the player is smaller, and is there again
    // when it is a card.
    const open = view === "card" ? panel : null;
    const compact = view === "compact";
    const large = !mini && !compact;
    const spread = glow === "spread";

    const hadFocus = useRef(false);
    const setView = useCallback(
      (nextView: MusicPlayerView) => {
        hadFocus.current = rootRef.current?.contains(rootRef.current.ownerDocument.activeElement) ?? false;
        setViewState(nextView);
        onViewChange?.(nextView);
      },
      [onViewChange]
    );

    const setPanel = useCallback(
      (nextPanel: MusicPlayerPanel | null) => {
        hadFocus.current = rootRef.current?.contains(rootRef.current.ownerDocument.activeElement) ?? false;
        setRequestedPanel(nextPanel);
      },
      []
    );

    // A view or panel change can remove the control that had focus (the
    // button that asked for it, a row of the panel that closed). Focus then
    // stays in the player, so the keys keep working.
    useEffect(() => {
      if (!hadFocus.current) return;
      hadFocus.current = false;
      const root = rootRef.current;
      if (!root) return;
      // A part that is leaving stays in the page while it fades out, and
      // would take focus with it when it goes.
      const active = root.ownerDocument.activeElement;
      const leaving =
        (!open && active?.closest("[data-music-player-part='panel']")) ||
        // The queue on its way out for the lyrics, or the other way around.
        active?.closest(`[data-panel]:not([data-panel="${open}"])`) ||
        (view === "mini" && active?.closest("[data-music-player-part='extra']")) ||
        (view !== "compact" && active?.closest("[data-music-player-part='compact']")) ||
        ((view === "mini" || view === "compact") &&
          active?.closest("[data-music-player-part='large'], [data-music-player-part='more']")) ||
        // The details the panel stands in for are hidden, not removed.
        active?.closest("[inert]");
      if (root.contains(active) && !leaving) return;
      (view === "mini" ? expandRef.current : root)?.focus({ preventScroll: true });
    }, [view, open]);

    const togglePanel = useCallback(
      (which: MusicPlayerPanel) => {
        if (which === "queue" ? !hasQueue : !hasLyrics) return;
        setPanel(open === which ? null : which);
        if (view !== "card") setView("card");
      },
      [hasLyrics, hasQueue, open, setPanel, setView, view]
    );

    const onPick = useCallback(
      (picked: MusicPlayerTrack) => {
        const s = live.current;
        if (picked.id === s.currentId) {
          toggle();
          return;
        }
        history.current.push(s.currentId);
        played.current.add(s.currentId);
        load(picked.id, true);
      },
      [load, toggle]
    );

    // ── Playing on a device ──────────────────────────────────────────────
    const canCast = useSyncExternalStore(neverChanges, hasRemote, () => false) && remotePlayback;
    const [casting, setCasting] = useState<RemotePlaybackState>("disconnected");
    /** Why the picker had nothing to offer, shown for 2 seconds. */
    const [castNote, setCastNote] = useState("");
    const devices = useRef<boolean | null>(null);
    const hasTrack = track != null;
    useEffect(() => {
      const audio = audioRef.current;
      // Off also takes it out of the browser's own menus.
      if (audio) audio.disableRemotePlayback = !remotePlayback;
      const remote = audio?.remote;
      if (!canCast || !hasTrack || !remote) return;
      const read = () => setCasting(remote.state);
      const events = ["connecting", "connect", "disconnect"] as const;
      for (const event of events) remote.addEventListener(event, read);
      let watch: number | undefined;
      let gone = false;
      remote
        .watchAvailability((available) => {
          devices.current = available;
        })
        .then((id) => {
          if (gone) void remote.cancelWatchAvailability(id).catch(() => {});
          else watch = id;
        })
        // This browser only looks for devices once asked.
        .catch(() => {});
      return () => {
        gone = true;
        for (const event of events) remote.removeEventListener(event, read);
        if (watch !== undefined) void remote.cancelWatchAvailability(watch).catch(() => {});
      };
    }, [canCast, hasTrack, remotePlayback]);
    useEffect(() => {
      if (!castNote) return;
      const timer = setTimeout(() => setCastNote(""), 2000);
      return () => clearTimeout(timer);
    }, [castNote]);

    const toggleCast = async () => {
      setCastNote("");
      try {
        // The same picker connects and disconnects.
        await audioRef.current?.remote.prompt();
      } catch (error) {
        const name = (error as DOMException).name;
        if (name === "NotSupportedError") setCastNote("This track can’t play on a device");
        // A picker closed by the listener is no error, unless it was empty.
        else if (name === "NotFoundError" || devices.current === false) {
          setCastNote("No device found");
        }
      }
    };

    // ── Picture in picture ───────────────────────────────────────────────
    // Only the view moves to the other window. The <audio> element and all
    // the state stay here, so the song plays on through both moves.
    const canPip =
      useSyncExternalStore(
        neverChanges,
        () => !!pipApi(),
        () => false
      ) && pictureInPicture;
    const [pip, setPip] = useState<PipWindow | null>(null);
    const pipHead = pip?.document.head;
    const [hovered, setHovered] = useState(false);
    // The room the player leaves in the page, so nothing jumps.
    const [left, setLeft] = useState({ width: 0, height: 0 });
    const hasWave = (track?.peaks?.length ?? 0) > 0;
    const windowOf = useCallback(
      (which: MusicPlayerView) => {
        const [width, height] = d.window[which];
        if (which !== "card") return { width, height };
        return {
          width,
          height: height - (hasWave ? 0 : d.window.wave) + (crowded ? d.window.row : 0),
        };
      },
      [d, hasWave, crowded]
    );

    const togglePip = async () => {
      if (pip) {
        pip.close();
        return;
      }
      const root = rootRef.current;
      if (!root) return;
      let next: PipWindow;
      try {
        next = await pipApi()!.requestWindow({
          ...windowOf(view),
          // Not the size it was left at, which another view may have had.
          preferInitialWindowPlacement: true,
        });
      } catch {
        // Refused: no click behind the call, or the page is in a frame.
        return;
      }
      await dressWindow(next);
      if (next.closed) return;
      if (!alive.current) {
        next.close();
        return;
      }
      setLeft({ width: root.offsetWidth, height: root.offsetHeight });
      // The pointer was over the player that goes, and it leaves without
      // saying so.
      next.addEventListener("pagehide", () => {
        setPip(null);
        setHovered(false);
      });
      setPip(next);
      setHovered(false);
    };

    const alive = useRef(true);
    useEffect(() => {
      alive.current = true;
      return () => {
        alive.current = false;
      };
    }, []);

    // The button that was pressed goes with the old window. Focus follows the
    // player to the new one, so the keys work there at once.
    const shownIn = useRef(pip);
    useEffect(() => {
      if (shownIn.current === pip) return;
      shownIn.current = pip;
      rootRef.current?.focus({ preventScroll: true });
    }, [pip]);

    // The window goes with the page's player.
    useEffect(() => () => pip?.close(), [pip]);

    /** The largest size the window has room for. */
    const fitting = useCallback(
      (win: PipWindow): MusicPlayerView => {
        const card = windowOf("card");
        const slack = 16;
        // Down to a small cover: a card with one still holds more than
        // compact in the same window.
        const rest = card.height - (card.width - 2 * d.pad);
        if (win.innerHeight >= rest + SMALLEST_COVER) return "card";
        return win.innerHeight >= windowOf("compact").height - slack ? "compact" : "mini";
      },
      [d, windowOf]
    );

    // A change of size resizes the window, and resizing the window by hand
    // changes the size.
    useEffect(() => {
      if (!pip) return;
      if (fitting(pip) === view) return;
      const { width, height } = windowOf(view);
      try {
        pip.resizeTo(
          width + pip.outerWidth - pip.innerWidth,
          height + pip.outerHeight - pip.innerHeight
        );
      } catch {
        // Only allowed on a click or a key. The check below then takes the
        // size that fits.
      }
    }, [pip, view, fitting, windowOf]);
    useEffect(() => {
      if (!pip) return;
      let timer = 0;
      // Once the window rests: it passes through every size on its way.
      const check = (after: number) => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          const next = fitting(pip);
          if (next !== view) setView(next);
        }, after);
      };
      const onResize = () => check(120);
      pip.addEventListener("resize", onResize);
      // A resize the last render cut short, or one the browser refused.
      check(500);
      return () => {
        clearTimeout(timer);
        pip.removeEventListener("resize", onResize);
      };
    }, [pip, view, fitting, setView]);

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

      const run = (action: () => unknown) => {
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
        if (key === "ArrowUp" && volumeControl) return run(() => nudgeVolume(0.05));
        if (key === "ArrowDown" && volumeControl) return run(() => nudgeVolume(-0.05));
      }
      if (key === "m" && volumeControl) return run(toggleMute);
      if (key === "h" && saveIcon) return run(toggleLike);
      if (key === "s" && hasQueue) return run(toggleShuffle);
      if (key === "r") return run(cycleRepeat);
      if (key === "q") return run(() => togglePanel("queue"));
      if (key === "l") return run(() => togglePanel("lyrics"));
      if (key === "c" && canCast) return run(toggleCast);
      if (key === "p" && canPip) return run(togglePip);
      if (key === "Escape" && large && volumeControl && volumeOpen) return run(() => setVolumeOpen(false));
      if (key === "Escape" && view !== "mini") return run(() => (open ? setPanel(null) : setView("mini")));
    };

    // ── Resizing ─────────────────────────────────────────────────────────
    // The handle has 3 stops and nothing between them: a pull of 48px snaps
    // to the next size, and the same drag can go on to the one after.
    const still = useReducedMotion() ?? false;
    const transportRef = useRef<HTMLDivElement>(null);
    const transport = useFluidHover(transportRef, { axis: "x" });
    const { registerItem: registerTransport } = transport;
    const previousRef = useCallback(
      (el: HTMLButtonElement | null) => registerTransport(0, el),
      [registerTransport]
    );
    const playRef = useCallback(
      (el: HTMLButtonElement | null) => registerTransport(1, el),
      [registerTransport]
    );
    const nextRef = useCallback(
      (el: HTMLButtonElement | null) => registerTransport(2, el),
      [registerTransport]
    );

    // The covers on either side are fetched ahead, or the next one would
    // slide in as an empty square.
    const at = queue.findIndex((t) => t.id === currentId);
    const coverAfter = queue[(at + 1) % queue.length]?.cover;
    const coverBefore = queue[at - 1]?.cover;
    useEffect(() => {
      for (const src of [coverAfter, coverBefore]) {
        if (src) new Image().src = src;
      }
    }, [coverAfter, coverBefore]);

    const [pulling, setPulling] = useState(false);
    // Under the pointer the volume keys work before the player is clicked, as
    // long as nothing else on the page has the focus.
    useEffect(() => {
      const doc = rootRef.current?.ownerDocument;
      if (!hovered || !volumeControl || !doc) return;
      const onKey = (e: globalThis.KeyboardEvent) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        if (doc.activeElement && doc.activeElement !== doc.body) return;
        e.preventDefault();
        nudgeVolume(e.key === "ArrowUp" ? 0.05 : -0.05);
      };
      doc.addEventListener("keydown", onKey);
      return () => doc.removeEventListener("keydown", onKey);
    }, [hovered, pip, volumeControl, nudgeVolume]);
    // The seek bar takes left and right, and leaves up and down to the volume.
    const seekKeys = (e: KeyboardEvent<HTMLDivElement>) => {
      if (!volumeControl || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      nudgeVolume(e.key === "ArrowUp" ? 0.05 : -0.05);
    };
    const [handleLit, setHandleLit] = useState(false);
    const pull = useRef<{
      /** Where the drag started, and where the player's top edge was then. */
      startY: number;
      startTop: number;
      /** The point the pull is measured from. */
      from: number;
      moved: boolean;
      snapped: boolean;
      at: number;
      lastY: number;
      /** px per ms, positive on the way up. */
      speed: number;
    } | null>(null);

    const stepSize = (delta: number) => {
      const next = SIZES[clamp(SIZES.indexOf(view) + delta, 0, SIZES.length - 1)];
      if (next === view) return false;
      setView(next);
      return true;
    };

    const onPullStart = (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setPulling(true);
      pull.current = {
        startY: e.clientY,
        startTop: restingTop(rootRef.current),
        from: e.clientY,
        moved: false,
        snapped: false,
        at: e.timeStamp,
        lastY: e.clientY,
        speed: 0,
      };
    };

    const onPullMove = (e: ReactPointerEvent<HTMLDivElement>) => {
      const active = pull.current;
      if (!active) return;
      const y = e.clientY;
      if (!active.moved && Math.abs(y - active.startY) < 4) return;
      active.moved = true;
      active.speed = (active.lastY - y) / Math.max(1, e.timeStamp - active.at);
      active.at = e.timeStamp;
      active.lastY = y;
      const rest = active.startY + restingTop(rootRef.current) - active.startTop;
      active.from = pullFrom(active.from, y, rest);
      const pulled = active.from - y;
      if (Math.abs(pulled) >= SNAP && stepSize(Math.sign(pulled))) {
        active.from = y;
        active.snapped = true;
      }
    };

    const onPullEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
      const active = pull.current;
      if (!active) return;
      setPulling(false);
      if (e.type === "pointerup") {
        // A press without a drag goes 1 size up, and from the card back down.
        if (!active.moved) stepSize(view === "card" ? -1 : 1);
        // A short flick is enough to snap. A pause before letting go is not
        // one.
        else if (!active.snapped && e.timeStamp - active.at < 80 && Math.abs(active.speed) > 0.4) {
          stepSize(Math.sign(active.speed));
        }
      }
      pull.current = null;
    };

    const onPullKey = (e: KeyboardEvent<HTMLDivElement>) => {
      const delta =
        e.key === "ArrowUp" || e.key === "ArrowRight"
          ? 1
          : e.key === "ArrowDown" || e.key === "ArrowLeft"
            ? -1
            : e.key === "End"
              ? 2
              : e.key === "Home"
                ? -2
                : e.key === "Enter" || e.key === " "
                  ? view === "card"
                    ? -1
                    : 1
                  : 0;
      if (delta === 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      stepSize(delta);
    };

    if (!track) return null;

    // Concentric corners: the cover's radius is the shell's minus the
    // padding between them, in every shape.
    const shell =
      shape.variant === "sharp" ? 1 : shape.variant === "pill" ? (mini ? 28 : 32) : mini ? 16 : 20;
    const pad = mini ? d.miniPad : d.pad;
    const coverRadius = Math.max(1, shell - pad);
    // In its own window the player fills it, whatever its size: a page cannot
    // hold the window to the player's sizes. The cover takes up the
    // difference, still a square: as large as the height left by the rest
    // allows, and never so wide that the title has no room.
    const room = windowOf(view);
    const coverBase = large ? room.width - 2 * pad : mini ? d.miniCoverSize : d.compactCoverSize;
    const coverWidest = large
      ? `100vw - ${2 * pad}px`
      : `max(${coverBase}px, 100vw - ${mini ? 280 : 220}px)`;
    const rest = room.height - coverBase;
    const fill = `max(24px, min(100vh - ${rest}px, ${coverWidest}))`;
    const inset = large ? 12 : 0;
    const fillGlow = pip && {
      width: `calc(${fill} - ${2 * inset}px)`,
      height: `calc(${fill} - ${2 * inset}px)`,
      left: large ? `calc(50% - ${fill} / 2 + ${inset}px)` : pad,
      // What the cover could not use is shared above and below.
      top: `calc(${pad + inset}px + max(0px, 100vh - ${rest}px - ${fill}) / 2)`,
    };
    const isLiked = liked.has(track.id);
    const saveLook = saveIcon || "heart";
    // The panel replaces the details: they leave fast, before it is in.
    const details = { opacity: open ? 0 : 1 };
    const detailsFade = {
      ...MORPH,
      opacity: open ? { type: "tween" as const, ...spring.fast.exit } : spring.moderate,
    };
    // A small cover needs a wider, stronger light to show around its edges.
    const light = mini
      ? { opacity: 0.7, scale: 1.4 }
      : compact
        ? { opacity: 0.7, scale: 1.25 }
        : { opacity: 0.5, scale: 1 };
    const Pause = icons.pause;
    const hiddenGlyph = still ? GLYPH_STILL : GLYPH_HIDDEN;
    const Loader = icons.loader;
    const Shuffle = icons.shuffle;
    const Lyric = icons.lyrics;
    const QueueGlyph = icons.queue;
    const RepeatGlyph = icons[repeat === "one" ? "repeat-one" : "repeat"];
    const repeatLabel =
      repeat === "off" ? "Repeat: off" : repeat === "all" ? "Repeat: queue" : "Repeat: this track";

    const PipGlyph = icons["picture-in-picture"];
    // Mini's window is one row tall: a bubble would cover the buttons.
    const noTips = pip && mini ? false : undefined;
    const CastGlyph = icons.cast;
    const castLabel = casting === "disconnected" ? "Connect to a device" : "Playing on a device";
    const pipLabel = pip ? "Back to the page" : "Picture in picture";
    // Where the groups stand: every size and kind of card moves them.
    const place = `${view} ${hasWave} ${crowded}`;

    // Compact's seek line, and the card's for a track with no waveform.
    const line = (
      <Clock time={time} duration={duration} held={scrubTime}>
        <MusicPlayerScrubber
          variant="line"
          onKeyDown={seekKeys}
          aria-label={`Seek in ${track.title}`}
          time={time}
          duration={duration}
          onSeek={seek}
          onScrub={setScrubTime}
        />
      </Clock>
    );

    // On the playback row, or on their own under it.
    const split = large && crowded;
    const level = muted ? 0 : volume;
    const VolumeGlyph = icons[level === 0 ? "volume-off" : level < 0.5 ? "volume-low" : "volume"];
    // Lyrics and Queue on the left, Volume and the device on the right. On
    // the playback row, Shuffle and Repeat stand between them and Play.
    const lyricsButton = (
      <IconButton
        index={0}
        label="Lyrics"
        shortcut="L"
        aria-pressed={open === "lyrics"}
        active={open === "lyrics"}
        onClick={() => togglePanel("lyrics")}
      >
        <Lyric size={d.icon} />
      </IconButton>
    );
    const queueButton = (
      <IconButton
        index={1}
        label="Queue"
        shortcut="Q"
        aria-pressed={open === "queue"}
        active={open === "queue"}
        onClick={() => togglePanel("queue")}
      >
        <QueueGlyph size={d.icon} />
      </IconButton>
    );
    const volumeButton = (
      <IconButton
        index={1}
        label={(!volumeOpen && volumeNote) || "Volume"}
        name="Volume"
        shortcut={!volumeOpen && volumeNote ? undefined : ["↑", "↓"]}
        tipOpen={!volumeOpen && volumeNote ? true : undefined}
        aria-expanded={volumeOpen}
        active={volumeOpen}
        onClick={() => setVolumeOpen(!volumeOpen)}
      >
        <VolumeGlyph size={d.icon} />
      </IconButton>
    );
    const castButton = (
      <IconButton
        index={2}
        label={castNote || castLabel}
        name={castLabel}
        shortcut={castNote ? undefined : "C"}
        tipOpen={castNote ? true : undefined}
        aria-busy={casting === "connecting" || undefined}
        active={casting !== "disconnected"}
        onClick={toggleCast}
      >
        <CastGlyph size={d.icon} />
      </IconButton>
    );

    const player = (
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
        onPointerEnter={(e) => {
          props.onPointerEnter?.(e);
          setHovered(e.pointerType === "mouse");
        }}
        onPointerLeave={(e) => {
          props.onPointerLeave?.(e);
          setHovered(false);
        }}
        style={pip ? undefined : { ...style, borderRadius: shell }}
        className={cn(
          "group/player relative flex max-w-full overflow-hidden outline-none",
          // In its own window the player is the window.
          pip ? "h-full w-full items-center justify-center" : "w-fit",
          surfaceClasses(surface, Math.min(surface + 2, 8)),
          // Over a colored surface the gray of secondary text sinks in, so
          // it is mixed from the main text color instead.
          spread &&
            "[--muted-foreground:color-mix(in_oklab,var(--foreground)_78%,transparent)]",
          !pip && className
        )}
      >
        {/* Mini opens on a click, so its whole surface takes the hover fill,
            under Play and Next, which keep their own on top. */}
        {mini && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-hover opacity-0 transition-opacity duration-80 group-hover/player:opacity-100"
          />
        )}

        {/* The handle sits in the padding along the top edge, so no size
            makes room for it. */}
        <motion.div
          layout
          transition={MORPH}
          role="slider"
          tabIndex={0}
          aria-label="Player size"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={SIZES.length - 1}
          aria-valuenow={SIZES.indexOf(view)}
          aria-valuetext={{ mini: "Mini", compact: "Compact", card: "Card" }[view]}
          data-music-player-part="handle"
          onPointerDown={onPullStart}
          onPointerMove={onPullMove}
          onPointerUp={onPullEnd}
          onPointerCancel={onPullEnd}
          onKeyDown={onPullKey}
          onPointerEnter={(e) => setHandleLit(e.pointerType === "mouse")}
          onPointerLeave={() => setHandleLit(false)}
          onFocus={(e) => setHandleLit(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => setHandleLit(false)}
          className={cn(
            "absolute inset-x-0 top-0 z-10 mx-auto flex h-3 w-20 cursor-ns-resize touch-none select-none justify-center rounded-b-md pt-1 focus-visible:ring-inset",
            FOCUS_RING
          )}
        >
          {/* Hidden until the player is hovered or the handle focused, then it
              grows in from half size out of a blur, and widens when reached.
              A touch screen has no hover to reveal it, so it stays. */}
          <motion.span
            className="h-1 w-9 rounded-full bg-muted-foreground pointer-coarse:transform-none! pointer-coarse:filter-none! pointer-coarse:opacity-50!"
            initial={false}
            animate={
              pulling || handleLit
                ? { opacity: 1, scale: 1, scaleX: 1.15, filter: "blur(0px)" }
                : hovered
                  ? { opacity: 0.5, scale: 1, scaleX: 1, filter: "blur(0px)" }
                  : { opacity: 0, scale: still ? 1 : 0.5, scaleX: 1, filter: still ? "blur(0px)" : "blur(4px)" }
            }
            transition={
              hovered || pulling || handleLit
                ? spring.slow
                : { type: "tween", ...spring.moderate.exit }
            }
          />
        </motion.div>

        <div
          className={cn(
            "relative flex min-w-0 shrink-0 overflow-hidden",
            // On 2 rows every button fits a phone at full size.
            !split && "@container/player",
            // Mini: the 2px hairline adds to the bottom padding, so the 8px
            // around the cover stay clear of it.
            mini
              ? cn("max-w-full items-center", d.miniShell)
              : cn("max-w-full flex-col", d.shell),
            pip && "size-full justify-center"
          )}
        >
          {/* The cover's own light: a blurred copy under it, so the card
              takes a little of each track's color. `spread` lays it under
              the whole player, controls included. 2 tracks trade places on
              the same spring, so the color never dips on the way. */}
          <AnimatePresence initial={false}>
            {glow !== "off" && (spread || !open) && track.cover && (
              <motion.img
                // Follows the cover from one size to the next.
                layout={!spread}
                key={`${track.id} ${glow}`}
                aria-hidden
                alt=""
                src={track.cover}
                draggable={false}
                data-music-player-glow={glow}
                className={cn(
                  "pointer-events-none absolute saturate-150",
                  spread
                    ? "inset-0 size-full scale-125 object-cover blur-3xl"
                    : mini
                      ? cn("blur-md", d.miniCover)
                      : compact
                        ? cn("blur-xl", d.compactCover)
                        : "aspect-square w-[calc(100%-48px)] blur-2xl"
                )}
                style={spread ? undefined : fillGlow || (large ? { left: 24, top: 24 } : { left: pad, top: pad })}
                initial={{ opacity: 0, scale: spread && !still ? SPREAD_SWELL : light.scale }}
                animate={spread ? { opacity: 0.5, scale: 1 } : light}
                exit={{ opacity: 0, scale: spread && !still ? SPREAD_SWELL : light.scale }}
                transition={spread ? SPREAD_GLOW : { ...GLOW, ...MORPH }}
              />
            )}
          </AnimatePresence>

          {/* What is playing: the cover, the title and the waveform. The queue
              and the lyrics take this same box, over details that keep their
              place, so opening either one moves nothing. */}
          <div
            className={cn(
              "relative flex",
              large ? "w-full flex-col" : "min-w-0 items-center gap-3",
              mini && "flex-1"
            )}
          >
            <motion.div
              layout
              initial={false}
              animate={details}
              transition={detailsFade}
              style={{ borderRadius: coverRadius, ...(pip && { width: fill, height: fill }) }}
              className={cn(
                "relative shrink-0 overflow-hidden bg-hover",
                pip && large && "self-center",
                mini && d.miniCover,
                compact && d.compactCover,
                large && "aspect-square w-full"
              )}
            >
              <AnimatePresence initial={false}>
                {track.cover && (
                  <motion.img
                    key={track.id}
                    alt=""
                    src={track.cover}
                    draggable={false}
                    variants={COVER}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
              </AnimatePresence>
            </motion.div>

            <motion.div
              layout="position"
              initial={false}
              animate={details}
              transition={detailsFade}
              inert={!!open}
              className={cn(
                "relative flex min-w-0 flex-1 items-center gap-2",
                // In line with the time and Shuffle below. A margin, not a
                // padding, so the title glides to it between sizes.
                large && cn("flex-none self-stretch", d.titleGap, d.titleInset)
              )}
            >
              {/* The words change at once: a name is read, not watched. */}
              <div className="min-w-0 flex-1">
                <div
                  className={cn("truncate text-foreground", type[mini ? "body" : "title"])}
                  style={{ fontVariationSettings: fontWeights.semibold }}
                >
                  {track.title}
                </div>
                {track.artist && (
                  <div
                    className={cn(
                      "truncate text-muted-foreground",
                      type[mini ? "caption" : "body"]
                    )}
                  >
                    {track.artist}
                  </div>
                )}
              </div>
              <IconGroup place={place} className={mini ? "contents" : "shrink-0 gap-0.5"}>
                <Appear root={pipHead} show={!mini && saveIcon !== false}>
                  <IconButton
                    index={0}
                    label={isLiked ? SAVE[saveLook].on : SAVE[saveLook].off}
                    name={SAVE[saveLook].off}
                    shortcut="H"
                    aria-pressed={isLiked}
                    onClick={toggleLike}
                  >
                    <SaveGlyph trackId={track.id} liked={isLiked} variant={saveLook} />
                  </IconButton>
                </Appear>
                {/* The card has it on the controls' row. */}
                <Appear root={pipHead} show={!mini && canPip}>
                  <IconButton index={3} label={pipLabel} shortcut="P" active={!!pip} onClick={togglePip}>
                    <PipGlyph size={d.icon} />
                  </IconButton>
                </Appear>
              </IconGroup>
            </motion.div>

            <AnimatePresence initial={false} mode="popLayout" root={pipHead}>
              {large && (
                <motion.div
                  key="scrubber"
                  data-music-player-part="large"
                  className="relative mt-3 w-full"
                  inert={!!open}
                  initial={{ opacity: 0 }}
                  animate={{ ...details, transition: open ? detailsFade.opacity : spring.slow }}
                  exit={{ opacity: 0, transition: spring.fast.exit }}
                >
                  {hasWave ? (
                    <>
                      <MusicPlayerScrubber
                        onKeyDown={seekKeys}
                        aria-label={`Seek in ${track.title}`}
                        time={time}
                        duration={duration}
                        peaks={track.peaks}
                        onSeek={seek}
                        onScrub={setScrubTime}
                      />
                      <Clock time={time} duration={duration} held={scrubTime} />
                    </>
                  ) : (
                    line
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  key={open}
                  role="group"
                  aria-label={open === "queue" ? "Queue" : "Lyrics"}
                  data-music-player-part="panel"
                  data-panel={open}
                  className="absolute inset-0 flex flex-col"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: spring.moderate }}
                  exit={{ opacity: 0, pointerEvents: "none", transition: spring.fast.exit }}
                >
                  {open === "queue" ? (
                    <div
                      data-music-player-scroll=""
                      className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-fade"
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
                  ) : (
                    <Lyrics
                      track={track}
                      time={time}
                      onSeek={(to) => {
                        seek(to);
                        if (!wantPlay.current) play();
                      }}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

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
                hasQueue ? d.openQueue : d.openSingle,
                FOCUS_RING
              )}
              style={{ borderRadius: shell }}
            />
          )}

          {/* Not a layout element itself: Shuffle and Repeat would ride along
              as it moves from mini's corner to the full width. Nor is it
              positioned: on the way out they hold their place in the player,
              not in this row, which has already shrunk. */}
          <div
            className={cn(
              "flex shrink-0 items-center",
              mini ? "gap-1" : "w-full",
              large && "mt-1",
              compact && "mt-2"
            )}
          >
            {/* The 2 sides take equal shares of the row, so Play stays in the
                middle however many buttons each one holds. A card with few
                buttons adds the lyrics and the queue outside Shuffle, and
                Volume and the device button outside Repeat. */}
            <IconGroup
              place={place}
              className={mini ? "contents" : cn("min-w-0 flex-1 basis-0", SIDE_GAP)}
            >
              <Appear root={pipHead} show={large && !split && hasLyrics} inPlace part="large">
                {lyricsButton}
              </Appear>
              <Appear root={pipHead} show={large && !split && hasQueue} inPlace part="large">
                {queueButton}
              </Appear>
              <Appear root={pipHead} show={!mini && hasQueue} inPlace>
                <IconButton
                  index={2}
                  label="Shuffle"
                  shortcut="S"
                  aria-pressed={shuffle}
                  active={shuffle}
                  onClick={toggleShuffle}
                >
                  <Shuffle size={d.icon} />
                </IconButton>
              </Appear>
            </IconGroup>
            {/* One hover fill and one tooltip for the 3, gliding from button
                to button. */}
            <motion.div
              ref={transportRef}
              layout
              transition={MORPH}
              className="relative flex items-center gap-0.5"
              onMouseEnter={transport.handlers.onMouseEnter}
              onMouseMove={transport.handlers.onMouseMove}
              onMouseLeave={transport.handlers.onMouseLeave}
              onClick={transport.handlers.onClick}
            >
              <FluidHoverHighlight hover={transport} className={shape.button} />
              <TooltipGroup>
                {hasQueue && (
                  <motion.div layout transition={MORPH} className="flex">
                    <Tooltip forceOpen={noTips} content="Previous" shortcut={["⇧", "←"]}>
                      <Button
                        variant="ghost"
                        size={d.button}
                        aria-label="Previous track"
                        ref={previousRef}
                        onClick={previous}
                        className={cn(OVERLAY_HOVER, mini ? "text-foreground" : cn(d.transport, TRANSPORT_FIT))}
                      >
                        <SkipGlyph presses={previousPresses} back />
                      </Button>
                    </Tooltip>
                  </motion.div>
                )}
                <motion.div layout transition={MORPH} className="flex">
                  <Tooltip forceOpen={noTips} content={playing ? "Pause" : "Play"} shortcut="Space">
                    <Button
                      variant="ghost"
                      size={d.button}
                      aria-label={playing ? "Pause" : "Play"}
                      aria-busy={waiting || undefined}
                      ref={playRef}
                      onClick={toggle}
                      // With no fill behind it, size is what sets Play apart: a larger
                      // glyph than Previous and Next, by as much in every view.
                      className={cn("text-foreground", OVERLAY_HOVER, d.playSvg, !mini && cn(d.transport, TRANSPORT_FIT))}
                    >
                      <span className={cn("grid", d.playBox, SQUEEZE)}>
                        <motion.span
                          className="col-start-1 row-start-1 flex"
                          initial={false}
                          animate={!playing ? GLYPH_SHOWN : hiddenGlyph}
                          transition={!playing ? PLAY_ENTER : PLAY_LEAVE}
                        >
                          <PlayGlyph size={d.play} />
                        </motion.span>
                        <motion.span
                          className="col-start-1 row-start-1 flex"
                          initial={false}
                          animate={playing && !waiting ? GLYPH_SHOWN : hiddenGlyph}
                          transition={playing && !waiting ? PLAY_ENTER : PLAY_LEAVE}
                        >
                          <Pause size={d.play} className="fill-current" />
                        </motion.span>
                        {/* Waiting on the network: the glyph gives way to a
                            spinner, and the button still pauses. */}
                        <motion.span
                          className="col-start-1 row-start-1 flex"
                          initial={false}
                          animate={waiting ? GLYPH_SHOWN : hiddenGlyph}
                          transition={waiting ? PLAY_ENTER : PLAY_LEAVE}
                        >
                          {/* eslint-disable-next-line no-restricted-syntax -- `loading` disables the button, and this one must still pause */}
                          <Loader size={d.play} className={waiting ? "animate-spin" : undefined} />
                        </motion.span>
                      </span>
                    </Button>
                  </Tooltip>
                </motion.div>
                {hasQueue && (
                  <motion.div layout transition={MORPH} className="flex">
                    <Tooltip forceOpen={noTips} content="Next" shortcut={["⇧", "→"]}>
                      <Button
                        variant="ghost"
                        size={d.button}
                        aria-label="Next track"
                        ref={nextRef}
                        onClick={next}
                        className={cn(OVERLAY_HOVER, mini ? "text-foreground" : cn(d.transport, TRANSPORT_FIT))}
                      >
                        <SkipGlyph presses={nextPresses} />
                      </Button>
                    </Tooltip>
                  </motion.div>
                )}
              </TooltipGroup>
            </motion.div>
            <IconGroup
              place={place}
              className={mini ? "contents" : cn("min-w-0 flex-1 basis-0 justify-end", SIDE_GAP)}
            >
              {/* On the same row, Repeat gives its place to the volume's
                  slider. */}
              <Appear root={pipHead} show={!mini && hasQueue && !(large && !split && volumeControl && volumeOpen)} inPlace>
                <IconButton
                  index={0}
                  label={repeatLabel}
                  shortcut="R"
                  active={repeat !== "off"}
                  onClick={cycleRepeat}
                >
                  <RepeatGlyph size={d.icon} />
                </IconButton>
              </Appear>
              <Appear root={pipHead} show={large && !split && volumeControl} inPlace part="large">
                {/* Out of the flow: opening it moves nothing. */}
                <VolumeSlider
                  value={level}
                  onChange={setVolume}
                  open={volumeOpen}
                  className={cn("absolute inset-y-0 right-full mr-1", d.volume)}
                />
                {volumeButton}
              </Appear>
              <Appear root={pipHead} show={large && !split && canCast} inPlace part="large">
                {castButton}
              </Appear>
            </IconGroup>
          </div>

          <AnimatePresence initial={false} mode="popLayout" root={pipHead}>
            {compact && (
              <motion.div
                key="progress"
                data-music-player-part="compact"
                className="relative mt-1 w-full"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: spring.slow }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
              >
                {line}
              </motion.div>
            )}
            {split && (
              <motion.div
                key="more"
                data-music-player-part="more"
                className="relative mt-3 flex w-full items-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: spring.slow }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
              >
                <IconGroup place={place} className={SIDE_GAP}>
                  {hasLyrics && lyricsButton}
                  {hasQueue && queueButton}
                </IconGroup>
                <div className="flex h-0 min-w-0 flex-1 items-center justify-end pl-2 pr-1">
                  {volumeControl && (
                    <VolumeSlider value={level} onChange={setVolume} open={volumeOpen} className="w-full max-w-24" />
                  )}
                </div>
                <IconGroup place={place} className={SIDE_GAP}>
                  {volumeControl && volumeButton}
                  {canCast && castButton}
                </IconGroup>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence initial={false}>
          {mini && <Hairline key="hairline" time={time} duration={duration} />}
        </AnimatePresence>

        <span className="sr-only" aria-live="polite">
          {castNote || volumeNote}
        </span>
        {/* Apart, or a note going away would read the track out again. */}
        <span className="sr-only" aria-live="polite">
          {failedId === track.id
            ? `${track.title} cannot be played`
            : playing
              ? `Playing ${track.title}${track.artist ? ` by ${track.artist}` : ""}`
              : ""}
        </span>
      </motion.div>
    );

    return (
      <SurfaceProvider value={surface}>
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
        {pip ? (
          <>
            <div
              data-slot="music-player-away"
              style={{ ...style, width: left.width, minHeight: left.height, borderRadius: shell }}
              className={cn(
                "flex max-w-full items-center justify-center gap-3 border border-dashed border-border px-3 text-muted-foreground",
                view === "mini" ? "flex-row" : "flex-col",
                type.body,
                className
              )}
            >
              Playing in its own window
              <Button variant="secondary" size="compact" onClick={() => pip.close()}>
                Bring back
              </Button>
            </div>
            {createPortal(
              <TooltipPortalContainer value={pip.document.body}>{player}</TooltipPortalContainer>,
              pip.document.body
            )}
          </>
        ) : (
          player
        )}
      </SurfaceProvider>
    );
  }
);
MusicPlayer.displayName = "MusicPlayer";

export {
  MusicPlayer,
  // The rules, for the unit tests.
  activeLine,
  formatTime,
  moveItem,
  pickNext,
  pickPrevious,
  pullFrom,
  reconcileOrder,
  reordered,
  resamplePeaks,
  scrubRate,
  spokenTime,
};
export type {
  MusicPlayerLyric,
  MusicPlayerPanel,
  MusicPlayerProps,
  MusicPlayerRepeat,
  MusicPlayerSaveIcon,
  MusicPlayerTrack,
  MusicPlayerView,
};
export default MusicPlayer;
