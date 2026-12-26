"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  Heart,
  ListMusic,
  MicVocal,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/springs";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { surfaceClasses } from "@/lib/surface-classes";
import { SurfaceProvider } from "@/lib/surface-context";
import { Button } from "@/registry/radix/button";
import { Slider } from "@/registry/radix/slider";
import { Tooltip } from "@/registry/radix/tooltip";
import { Tabs, TabsItem, TabsPanel } from "@/registry/radix/tabs";
import { formatTime } from "./logic";
import { Lyrics } from "./lyrics";
import { Queue } from "./queue";
import { Scrubber } from "./scrubber";
import { trackCover, trackPeaks, type Track } from "./tracks";
import type { Player } from "./use-player";

// ---------------------------------------------------------------------------
// One player in 3 sizes. `mini` is a bar: cover, title, play, next. `card`
// adds the waveform, the full transport and the volume. `full` opens a panel
// beside the card for the queue or the lyrics.
//
// The cover, the title and the play button are the same elements in every
// size, so changing size moves them to their new place instead of swapping
// one layout for another. A change can be reversed halfway and they turn
// around from wherever they are.
//
// Keys, while focus is anywhere in the player: Space or K plays and pauses,
// ← → seek 5 seconds, ⇧← ⇧→ change track, ↑ ↓ set the volume, M mutes,
// H likes, S shuffles, R repeats, Q and L open the queue and the lyrics,
// Esc steps the size back down.
// ---------------------------------------------------------------------------

export type PlayerSize = "mini" | "card" | "full";
type Panel = "queue" | "lyrics";

interface MusicPlayerProps {
  player: Player;
  defaultSize?: PlayerSize;
  className?: string;
}

const SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };
const HIDDEN = { opacity: 0, scale: 0.6, filter: "blur(4px)" };
const ENTER = { type: "tween" as const, duration: spring.fast.duration, ease: "easeOut" as const };
const LEAVE = { type: "tween" as const, ...spring.fast.exit, ease: "easeIn" as const };

// The size change rides the slow tier: the whole surface moves.
const MORPH = { layout: spring.slow };

export function MusicPlayer({ player, defaultSize = "card", className }: MusicPlayerProps) {
  const [size, setSizeState] = useState<PlayerSize>(defaultSize);
  const [panel, setPanel] = useState<Panel>("queue");
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const hadFocus = useRef(false);
  const coverRef = useRef<HTMLDivElement>(null);
  const shape = useShape();
  const reduceMotion = useReducedMotion() ?? false;
  // A track picked in the queue: its cover flies from the row to the
  // player's cover, so the eye sees which row became what is playing.
  const [flight, setFlight] = useState<{
    id: string;
    src: string;
    from: { x: number; y: number; scale: number };
    to: { x: number; y: number; size: number };
  } | null>(null);

  const onPick = useCallback(
    (picked: Track, thumb: HTMLElement | null) => {
      const root = rootRef.current?.getBoundingClientRect();
      const to = coverRef.current?.getBoundingClientRect();
      const from = thumb?.getBoundingClientRect();
      if (reduceMotion || !root || !to || !from || to.width === 0) return;
      setFlight({
        id: picked.id,
        src: trackCover(picked),
        from: { x: from.left - root.left, y: from.top - root.top, scale: from.width / to.width },
        to: { x: to.left - root.left, y: to.top - root.top, size: to.width },
      });
    },
    [reduceMotion]
  );

  const { track, playing, time, duration } = player;
  const mini = size === "mini";
  const full = size === "full";
  const liked = player.liked.has(track.id);

  // Concentric corners: the cover's radius is the shell's minus the padding
  // between them, in every shape.
  const pad = mini ? 8 : 12;
  const shell =
    shape.variant === "sharp" ? 1 : shape.variant === "pill" ? (mini ? 28 : 32) : mini ? 16 : 20;
  const coverRadius = Math.max(1, shell - pad);

  const setSize = useCallback((next: PlayerSize) => {
    hadFocus.current = rootRef.current?.contains(document.activeElement) ?? false;
    setSizeState(next);
  }, []);

  // A size change can remove the button that asked for it. Focus then stays
  // in the player, so the keys keep working.
  useEffect(() => {
    if (!hadFocus.current) return;
    hadFocus.current = false;
    const root = rootRef.current;
    if (!root) return;
    // A part that is leaving stays in the page while it fades out, and
    // would take focus with it when it goes.
    const active = document.activeElement;
    const leaving =
      (size !== "full" && active?.closest("[data-part='panel']")) ||
      (size === "mini" && active?.closest("[data-part='extra']"));
    if (root.contains(active) && !leaving) return;
    (size === "mini" ? expandRef.current : root)?.focus({ preventScroll: true });
  }, [size]);

  const togglePanel = useCallback(
    (which: Panel) => {
      if (size === "full" && panel === which) {
        setSize("card");
        return;
      }
      setPanel(which);
      setSize("full");
    },
    [panel, setSize, size]
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, [contenteditable='true']")) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // A focused control keeps the keys it already uses: Space presses a
    // button, arrows move a slider, a tab or a queue row.
    const ownsSpace = target.closest("button, a, [role='slider'], [role='tab']") !== null;
    const ownsArrows =
      target.closest("[role='slider'], [role='tablist'], [data-reorder], [data-scroll]") !== null;

    const run = (action: () => void) => {
      e.preventDefault();
      action();
    };

    if (key === " " && !ownsSpace) return run(player.toggle);
    if (key === "k") return run(player.toggle);
    if (e.shiftKey && key === "ArrowRight") return run(player.next);
    if (e.shiftKey && key === "ArrowLeft") return run(player.previous);
    if (e.shiftKey) return;
    if (!ownsArrows) {
      if (key === "ArrowRight") return run(() => player.seekBy(5));
      if (key === "ArrowLeft") return run(() => player.seekBy(-5));
      if (key === "ArrowUp") return run(() => player.setVolume(player.volume + 0.05));
      if (key === "ArrowDown") return run(() => player.setVolume(player.volume - 0.05));
    }
    if (key === "m") return run(player.toggleMute);
    if (key === "h") return run(() => player.toggleLike());
    if (key === "s") return run(player.toggleShuffle);
    if (key === "r") return run(player.cycleRepeat);
    if (key === "q") return run(() => togglePanel("queue"));
    if (key === "l") return run(() => togglePanel("lyrics"));
    if (key === "Escape" && size !== "mini") return run(() => setSize(full ? "card" : "mini"));
  };

  const cover = trackCover(track);
  const VolumeIcon = player.muted || player.volume === 0 ? VolumeX : player.volume < 0.5 ? Volume1 : Volume2;

  return (
    <SurfaceProvider value={2}>
      <motion.div
        ref={rootRef}
        layout
        transition={MORPH}
        role="region"
        aria-label="Music player"
        tabIndex={-1}
        data-keyboard-scope=""
        data-player-size={size}
        onKeyDown={onKeyDown}
        style={{ borderRadius: shell }}
        className={cn(
          "relative flex max-w-full overflow-hidden outline-none",
          surfaceClasses(2, 4),
          full && "flex-col md:flex-row",
          className
        )}
      >
        <div
          className={cn(
            "relative flex min-w-0 shrink-0",
            mini
              ? "w-[min(320px,calc(100vw-32px))] items-center gap-3 p-2"
              : "w-[min(352px,calc(100vw-32px))] flex-col p-3"
          )}
        >
          {/* The cover's own light: a blurred copy under it, so the card
              takes a little of each track's color. */}
          <AnimatePresence initial={false}>
            {!mini && (
              <motion.img
                key={track.id}
                aria-hidden
                alt=""
                src={cover}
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
            <AnimatePresence initial={false} custom={flight ? 0 : player.direction}>
              <motion.img
                key={track.id}
                alt=""
                src={cover}
                draggable={false}
                custom={flight ? 0 : player.direction}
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
            </AnimatePresence>
          </motion.div>

          <motion.div
            layout="position"
            transition={MORPH}
            className={cn("relative flex min-w-0 flex-1 items-center gap-2", !mini && "mt-3 w-full flex-none")}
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
                    className={cn("truncate text-foreground", mini ? "text-site-body" : "text-site-title")}
                    style={{ fontVariationSettings: fontWeights.semibold }}
                  >
                    {track.title}
                  </div>
                  <div
                    className={cn(
                      "truncate text-muted-foreground",
                      mini ? "text-site-caption" : "text-site-body"
                    )}
                  >
                    {track.artist}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
            <Appear show={!mini}>
              <Tooltip content={liked ? "Unlike" : "Like"} shortcut="H">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Like"
                  aria-pressed={liked}
                  onClick={() => player.toggleLike()}
                  className={liked ? "text-foreground" : undefined}
                >
                  <Heart className={cn("transition-[fill] duration-80", liked ? "fill-current" : "fill-transparent")} />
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
              aria-label={`Open player, ${track.title} by ${track.artist}`}
              onClick={() => setSize("card")}
              className="absolute inset-y-0 left-0 right-[88px] cursor-pointer rounded-[inherit] outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
              style={{ borderRadius: shell }}
            />
          )}

          <AnimatePresence initial={false} mode="popLayout">
            {!mini && (
              <motion.div
                key="scrubber"
                data-part="extra"
                className="relative mt-3 w-full"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: spring.slow }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
              >
                <Scrubber
                  peaks={trackPeaks(track)}
                  time={time}
                  duration={duration}
                  onSeek={player.seek}
                  onScrub={setScrubTime}
                  label={`Seek in ${track.title}`}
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
              mini ? "gap-1" : "mt-1 w-full justify-between"
            )}
          >
            <Appear show={!mini} layout>
              <Tooltip content={player.shuffle ? "Shuffle is on" : "Shuffle"} shortcut="S">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Shuffle"
                  aria-pressed={player.shuffle}
                  active={player.shuffle}
                  onClick={player.toggleShuffle}
                  className={player.shuffle ? "text-foreground" : undefined}
                >
                  <Shuffle />
                </Button>
              </Tooltip>
            </Appear>
            <Appear show={!mini} layout>
              <Tooltip content="Previous" shortcut={["⇧", "←"]}>
                <Button variant="ghost" size="icon" aria-label="Previous track" onClick={player.previous}>
                  <SkipBack className="fill-current" />
                </Button>
              </Tooltip>
            </Appear>
            <motion.div layout transition={MORPH} className="flex">
              <Tooltip content={playing ? "Pause" : "Play"} shortcut="Space">
                <Button
                  variant={mini ? "ghost" : "primary"}
                  size="icon"
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={player.toggle}
                  className={cn(mini ? "text-foreground" : "size-11")}
                >
                  <span className="grid size-4">
                    <motion.span
                      className="col-start-1 row-start-1 flex"
                      initial={false}
                      animate={playing ? HIDDEN : SHOWN}
                      transition={playing ? LEAVE : ENTER}
                    >
                      {/* Nudged 1px right: a triangle's weight sits left of
                          its box, so centered it looks off-center. */}
                      <Play className="translate-x-px fill-current" />
                    </motion.span>
                    <motion.span
                      className="col-start-1 row-start-1 flex"
                      initial={false}
                      animate={playing ? SHOWN : HIDDEN}
                      transition={playing ? ENTER : LEAVE}
                    >
                      <Pause className="fill-current" />
                    </motion.span>
                  </span>
                </Button>
              </Tooltip>
            </motion.div>
            <motion.div layout transition={MORPH} className="flex">
              <Tooltip content="Next" shortcut={["⇧", "→"]}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Next track"
                  onClick={player.next}
                  className={mini ? "text-foreground" : undefined}
                >
                  <SkipForward className="fill-current" />
                </Button>
              </Tooltip>
            </motion.div>
            <Appear show={!mini} layout>
              <Tooltip
                content={
                  player.repeat === "off"
                    ? "Repeat"
                    : player.repeat === "all"
                      ? "Repeating the queue"
                      : "Repeating this track"
                }
                shortcut="R"
              >
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={
                    player.repeat === "off"
                      ? "Repeat: off"
                      : player.repeat === "all"
                        ? "Repeat: queue"
                        : "Repeat: this track"
                  }
                  active={player.repeat !== "off"}
                  onClick={player.cycleRepeat}
                  className={player.repeat !== "off" ? "text-foreground" : undefined}
                >
                  {player.repeat === "one" ? <Repeat1 /> : <Repeat />}
                </Button>
              </Tooltip>
            </Appear>
          </motion.div>

          <AnimatePresence initial={false} mode="popLayout">
            {!mini && (
              <motion.div
                key="footer"
                data-part="extra"
                className="relative mt-1 flex w-full items-center gap-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: spring.slow }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
              >
                <Tooltip content={player.muted ? "Unmute" : "Mute"} shortcut="M">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Mute"
                    aria-pressed={player.muted}
                    onClick={player.toggleMute}
                  >
                    <VolumeIcon />
                  </Button>
                </Tooltip>
                <Slider
                  size="compact"
                  aria-label="Volume"
                  value={player.muted ? 0 : Math.round(player.volume * 100)}
                  onChange={(v) => player.setVolume((v as number) / 100)}
                  min={0}
                  max={100}
                  step={1}
                  showValue={false}
                  className="w-28"
                />
                <span className="flex-1" />
                <Tooltip content="Lyrics" shortcut="L">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Lyrics"
                    aria-pressed={full && panel === "lyrics"}
                    active={full && panel === "lyrics"}
                    onClick={() => togglePanel("lyrics")}
                  >
                    <MicVocal />
                  </Button>
                </Tooltip>
                <Tooltip content="Queue" shortcut="Q">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Queue"
                    aria-pressed={full && panel === "queue"}
                    active={full && panel === "queue"}
                    onClick={() => togglePanel("queue")}
                  >
                    <ListMusic />
                  </Button>
                </Tooltip>
                <Tooltip content="Minimize" shortcut="Esc">
                  <Button variant="ghost" size="icon" aria-label="Minimize player" onClick={() => setSize("mini")}>
                    <Minimize2 />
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
              data-part="panel"
              className="relative h-[360px] w-full shrink-0 border-t border-border md:h-auto md:w-[340px] md:border-l md:border-t-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: spring.slow }}
              exit={{ opacity: 0, transition: spring.fast.exit }}
            >
              <div className="absolute inset-0 flex flex-col p-3">
                <Tabs
                  idPrefix="cadence"
                  selectedIndex={panel === "queue" ? 0 : 1}
                  onSelect={(i) => setPanel(i === 0 ? "queue" : "lyrics")}
                  aria-label="Panel"
                >
                  <TabsItem index={0} icon={ListMusic} label="Queue" />
                  <TabsItem index={1} icon={MicVocal} label="Lyrics" />
                </Tabs>
                <TabsPanel
                  index={0}
                  selectedIndex={panel === "queue" ? 0 : 1}
                  idPrefix="cadence"
                  className="scroll-fade mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain"
                  data-scroll=""
                >
                  <Queue player={player} onPick={onPick} />
                </TabsPanel>
                <TabsPanel
                  index={1}
                  selectedIndex={panel === "queue" ? 0 : 1}
                  idPrefix="cadence"
                  className="mt-2 flex min-h-0 flex-1 flex-col"
                >
                  <Lyrics player={player} className="min-h-0 flex-1" />
                </TabsPanel>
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

        {/* Mini has no waveform: a hairline along the bottom edge keeps the
            position in view. */}
        <AnimatePresence initial={false}>
          {mini && <Hairline key="hairline" time={time} duration={duration} />}
        </AnimatePresence>

        <span className="sr-only" aria-live="polite">
          {playing ? `Playing ${track.title} by ${track.artist}` : ""}
        </span>
      </motion.div>
    </SurfaceProvider>
  );
}

/** A control that only some sizes have: it fades in and out in place, and
 *  with `layout` slides along with its neighbours. */
function Appear({ show, layout = false, children }: { show: boolean; layout?: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {show && (
        <motion.div
          layout={layout}
          data-part="extra"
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
      if (leftRef.current) leftRef.current.textContent = `-${formatTime(Math.max(0, Math.ceil(duration) - whole))}`;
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
    <div aria-hidden className="mt-1 flex justify-between text-site-caption tabular-nums text-muted-foreground">
      <span ref={elapsedRef}>0:00</span>
      <span ref={leftRef}>-0:00</span>
    </div>
  );
}

function Hairline({ time, duration }: { time: MotionValue<number>; duration: number }) {
  const scaleX = useTransform(time, (t) => (duration > 0 ? t / duration : 0));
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
