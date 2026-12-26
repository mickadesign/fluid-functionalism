"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { animate, useMotionValueEvent, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/springs";
import { fontWeights } from "@/lib/font-weight";
import { activeLine } from "./logic";
import { lyricStarts } from "./tracks";
import type { Player } from "./use-player";

// ---------------------------------------------------------------------------
// The lyrics, in time with the track. The line being sung is dark and
// heavier, and the list keeps it in the middle. Click a line to jump to it.
// Scroll by hand and the list stops following for 4 seconds, so reading
// ahead is not undone by the next line.
// ---------------------------------------------------------------------------

const HOLD_MS = 4000;

interface LyricsProps {
  player: Player;
  className?: string;
}

export function Lyrics({ player, className }: LyricsProps) {
  const { track, time, seek, play, playing } = player;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const holdUntil = useRef(0);
  const scrolling = useRef<ReturnType<typeof animate> | null>(null);
  const reduceMotion = useReducedMotion() ?? false;

  const starts = useMemo(() => lyricStarts(track), [track]);
  const [active, setActive] = useState(() => activeLine(starts, time.get()));

  // The position changes every frame; the line changes every few seconds.
  // Only a new line re-renders.
  useMotionValueEvent(time, "change", (t) => {
    const index = activeLine(starts, t);
    setActive((prev) => (prev === index ? prev : index));
  });
  useEffect(() => {
    setActive(activeLine(starts, time.get()));
    holdUntil.current = 0;
  }, [starts, time]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (performance.now() < holdUntil.current) return;
    const line = lineRefs.current[Math.max(active, 0)];
    if (!line) return;
    const target = Math.max(
      0,
      line.offsetTop - (scroller.clientHeight - line.offsetHeight) / 2
    );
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
  }, [active, reduceMotion, track]);

  const hold = () => {
    scrolling.current?.stop();
    holdUntil.current = performance.now() + HOLD_MS;
  };

  return (
    <div
      ref={scrollerRef}
      onWheel={hold}
      onTouchMove={hold}
      onKeyDown={(e) => {
        if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) hold();
      }}
      data-scroll=""
      // A size container, so the list's padding can be half the scroller's
      // height: the first and the last line can then sit in the middle too.
      style={{ containerType: "size" }}
      className={cn("scroll-fade relative overflow-y-auto overscroll-contain", className)}
    >
      <ol aria-label={`Lyrics of ${track.title}`} className="flex flex-col gap-1 px-1 py-[calc(50cqh-20px)]">
        {track.lyrics.map((line, i) => (
          <li key={`${track.id}-${i}`}>
            <button
              ref={(node) => {
                lineRefs.current[i] = node;
              }}
              type="button"
              aria-current={i === active ? "true" : undefined}
              onClick={() => {
                holdUntil.current = 0;
                seek(starts[i]);
                if (!playing) play();
              }}
              className={cn(
                "block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-site-title outline-none",
                "transition-[color,font-variation-settings] duration-80",
                "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]",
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
