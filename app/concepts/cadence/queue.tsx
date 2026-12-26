"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/springs";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { surfaceClasses } from "@/lib/surface-classes";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { formatTime } from "./logic";
import { trackCover, trackDuration, type Track } from "./tracks";
import type { Player } from "./use-player";

// ---------------------------------------------------------------------------
// The queue: every track in play order. Click a row to play it. Drag a row
// by its grip to move it, or focus the grip and press the up and down
// arrows. The hover fill glides between rows and stands aside during a drag,
// and the playing row shows a level meter that moves with the sound.
// ---------------------------------------------------------------------------

interface QueueProps {
  player: Player;
  /** A row was picked: the track, and the cover in its row, for a player
   *  that wants to show where the new cover came from. */
  onPick?: (track: Track, cover: HTMLElement | null) => void;
  className?: string;
}

export function Queue({ player, onPick, className }: QueueProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shape = useShape();
  const hover = useFluidHover(containerRef);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const ids = player.queue.map((t) => t.id);

  const move = (track: Track, delta: number) => {
    const from = ids.indexOf(track.id);
    const to = Math.min(ids.length - 1, Math.max(0, from + delta));
    if (to === from) return;
    player.move(track.id, delta);
    setAnnouncement(`${track.title}, ${to + 1} of ${ids.length}`);
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative", className)}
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
        onReorder={(next) => player.reorder(next as string[])}
        aria-label="Queue"
        className="relative flex flex-col"
      >
        {player.queue.map((track, index) => (
          <QueueRow
            key={track.id}
            track={track}
            index={index}
            player={player}
            registerItem={hover.registerItem}
            onPick={onPick}
            dragging={draggingId === track.id}
            onDragChange={(on) => setDraggingId(on ? track.id : null)}
            onMove={(delta) => move(track, delta)}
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
  track: Track;
  index: number;
  player: Player;
  registerItem: (index: number, element: HTMLElement | null) => void;
  onPick?: (track: Track, cover: HTMLElement | null) => void;
  dragging: boolean;
  onDragChange: (dragging: boolean) => void;
  onMove: (delta: number) => void;
}

function QueueRow({
  track,
  index,
  player,
  registerItem,
  onPick,
  dragging,
  onDragChange,
  onMove,
}: QueueRowProps) {
  const ref = useRef<HTMLLIElement>(null);
  const coverRef = useRef<HTMLSpanElement>(null);
  const controls = useDragControls();
  const shape = useShape();
  const current = player.track.id === track.id;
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
        // Lifted off the list while it is dragged, one surface up.
        dragging && cn("z-10", surfaceClasses(4, 4))
      )}
    >
      <button
        type="button"
        onClick={() => {
          if (current) {
            player.toggle();
            return;
          }
          onPick?.(track, coverRef.current);
          player.play(track.id);
        }}
        className={cn(
          "flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 pl-2 pr-1 text-left outline-none",
          shape.item,
          "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
        )}
      >
        <span ref={coverRef} className="relative size-9 shrink-0 overflow-hidden rounded-[4px] bg-hover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={trackCover(track)} alt="" draggable={false} className="size-full object-cover" />
          {current && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/45">
              <LevelMeter player={player} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          {/* The ghost span holds the row at its semibold width, so the
              title never shifts when its track starts playing. */}
          <span className="grid text-site-body">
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
          <span className="block truncate text-site-caption text-muted-foreground">
            {track.artist}
          </span>
        </span>
        <span className="shrink-0 text-site-caption tabular-nums text-muted-foreground">
          {formatTime(trackDuration(track))}
        </span>
      </button>
      <button
        type="button"
        aria-label={`Reorder ${track.title}`}
        aria-keyshortcuts="ArrowUp ArrowDown"
        data-reorder=""
        onPointerDown={(e) => controls.start(e)}
        onKeyDown={onGripKey}
        className={cn(
          "flex h-full w-8 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground outline-none active:cursor-grabbing",
          // Quiet until the row is pointed at or the grip has focus; always
          // shown where there is no hover to reveal it.
          "opacity-0 transition-opacity duration-80 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100",
          dragging && "opacity-100",
          shape.item,
          "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
        )}
      >
        <GripVertical size={14} strokeWidth={1.5} />
      </button>
    </Reorder.Item>
  );
}

/** 3 bars that follow the low, mid and high end of what is sounding. Paused,
 *  they rest as 3 dots. With reduced motion they hold still at mid height. */
function LevelMeter({ player }: { player: Player }) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const reduceMotion = useReducedMotion() ?? false;
  const { playing, getLevels } = player;

  useEffect(() => {
    const set = (values: readonly number[]) => {
      bars.current.forEach((bar, i) => {
        if (bar) bar.style.transform = `scaleY(${values[i]})`;
      });
    };
    if (!playing) {
      set([0.2, 0.2, 0.2]);
      return;
    }
    if (reduceMotion) {
      set([0.6, 0.9, 0.5]);
      return;
    }
    let frame = 0;
    const loop = () => {
      const levels = getLevels();
      // Each band has its own usual range, so each is stretched to fill the
      // bar: the bass sits high, the top end low.
      set(
        levels
          ? [
              Math.min(1, 0.2 + levels[0] * 0.7),
              Math.min(1, 0.2 + levels[1] * 1.5),
              Math.min(1, 0.2 + levels[2] * 2.6),
            ]
          : [0.2, 0.2, 0.2]
      );
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, reduceMotion, getLevels]);

  return (
    <span aria-hidden className="flex h-3.5 items-end gap-[2px]">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          ref={(node) => {
            bars.current[i] = node;
          }}
          className="h-full w-[3px] origin-bottom rounded-[1px] bg-white"
          style={{ transform: "scaleY(0.2)" }}
        />
      ))}
    </span>
  );
}
