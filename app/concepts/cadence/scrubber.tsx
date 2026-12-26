"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/springs";
import { clamp, formatTime, resamplePeaks, scrubRate, spokenTime, swell } from "./logic";

// ---------------------------------------------------------------------------
// The track as a row of bars, drawn from its waveform. What has played is
// dark, the rest is faint. Bars swell under the pointer, a time rides above
// it, and the stretch between the playhead and the pointer lights halfway to
// show what a click would skip.
//
// Drag to seek. Pull the pointer away from the bars while dragging and the
// same movement covers half, then a quarter of the time, for landing on an
// exact second. The track moves to the new time when the drag is released.
//
// It is one slider to a keyboard and a screen reader: arrows move 5 seconds,
// Page Up and Page Down 30, Home and End jump to the ends.
// ---------------------------------------------------------------------------

const BAR = 2;
const GAP = 2;
const HEIGHT = 48;

interface ScrubberProps {
  /** The track's loudness over time, any number of samples from 0 to 1. */
  peaks: readonly number[];
  /** Seconds into the track, live. */
  time: MotionValue<number>;
  duration: number;
  onSeek: (time: number) => void;
  /** The time a drag is on, or null once it is released. */
  onScrub?: (time: number | null) => void;
  label?: string;
  className?: string;
}

export function Scrubber({
  peaks,
  time,
  duration,
  onSeek,
  onScrub,
  label = "Seek",
  className,
}: ScrubberProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion() ?? false;

  // Pointer x in px from the left edge, how present the hover is (0 to 1),
  // and the time a drag is holding (-1 when there is no drag).
  const hoverX = useMotionValue(0);
  const presence = useMotionValue(0);
  const scrub = useMotionValue(-1);

  const size = useRef({ width: 0, dpr: 1 });
  const bars = useRef<number[]>([]);
  const colors = useRef({ played: "#000", rest: "#888" });
  const frame = useRef(0);
  const drag = useRef<{ lastX: number; originY: number; value: number } | null>(null);

  const peakList = useMemo(() => [...peaks], [peaks]);

  const draw = useCallback(() => {
    frame.current = 0;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const { width, dpr } = size.current;
    if (!canvas || !ctx || width === 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, HEIGHT);

    const list = bars.current;
    const held = scrub.get();
    const at = held >= 0 ? held : time.get();
    const playedTo = duration > 0 ? (at / duration) * width : 0;
    const strength = presence.get();
    const pointer = hoverX.get();
    const mid = HEIGHT / 2;

    for (let i = 0; i < list.length; i++) {
      const x = i * (BAR + GAP);
      const center = x + BAR / 2;
      // At rest a bar uses at most 70% of the height, which leaves the swell
      // room to grow into.
      const lift = reduceMotion ? 0 : swell(center - pointer) * strength;
      const h = Math.max(2, list[i] * HEIGHT * (0.7 + 0.3 * lift) + lift * 4);
      const isPlayed = center <= playedTo;
      const between =
        strength > 0 &&
        !isPlayed &&
        center <= pointer &&
        // The preview only runs forward from the playhead.
        pointer > playedTo;
      ctx.fillStyle = isPlayed ? colors.current.played : colors.current.rest;
      ctx.globalAlpha = isPlayed ? 1 : between ? 0.42 + 0.3 * strength : 0.42;
      ctx.beginPath();
      ctx.roundRect(x, mid - h / 2, BAR, h, 1);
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

  // Sized to its box: the bar count follows the width, and the backing store
  // follows the screen's pixel density so bars stay sharp.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const measure = () => {
      const width = root.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      size.current = { width, dpr };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      bars.current = resamplePeaks(peakList, Math.floor((width + GAP) / (BAR + GAP)));
      draw();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [peakList, draw]);

  // The bars take the theme's 2 text colors, read off the canvas itself, and
  // again whenever the theme flips.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const read = () => {
      const style = getComputedStyle(canvas);
      colors.current = { played: style.color, rest: style.outlineColor };
      requestDraw();
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", read);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", read);
    };
  }, [requestDraw]);

  const timeAt = useCallback(
    (clientX: number) => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return 0;
      return clamp((clientX - rect.left) / rect.width, 0, 1) * duration;
    },
    [duration]
  );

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

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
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
    },
    [duration, hoverX, onScrub, scrub, writeBubble]
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      const value = timeAt(e.clientX);
      drag.current = { lastX: e.clientX, originY: rect.top + rect.height / 2, value };
      scrub.set(value);
      onScrub?.(value);
      hoverX.set(clamp(e.clientX - rect.left, 0, rect.width));
      writeBubble(value, 1);
      show();
    },
    [hoverX, onScrub, scrub, show, timeAt, writeBubble]
  );

  const release = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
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
    },
    [hide, onScrub, onSeek, scrub]
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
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
    },
    [duration, onSeek, time]
  );

  // The slider's value for assistive tech, written once a second rather than
  // once a frame.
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
    clamp(x, 18, Math.max(18, size.current.width - 18))
  );

  return (
    <div
      ref={rootRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={Math.floor(duration)}
      aria-valuenow={0}
      data-seek=""
      className={cn(
        "relative w-full cursor-pointer touch-none select-none rounded-[var(--shape-input-radius,8px)] outline-none",
        "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] focus-visible:ring-offset-4 focus-visible:ring-offset-transparent",
        className
      )}
      style={{ height: HEIGHT }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") show();
      }}
      onPointerLeave={hide}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={(e) => release(e, true)}
      onPointerCancel={(e) => release(e, false)}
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
          className="block -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 text-site-micro tabular-nums text-background"
        />
      </motion.span>
    </div>
  );
}
