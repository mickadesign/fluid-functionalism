"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { spring } from "@/lib/springs";
import type { ItemRect } from "@/hooks/use-fluid-hover";

// Run the layout effect on the client (where it must fire before paint, so a
// merge/split shows on the first frame) and a no-op-safe useEffect on the server.
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Edge spring for the selected-bg merge/split: spring.moderate (critically
// damped) so converging edges meet exactly instead of overshooting. On a merge
// the inner corners trail by `cornerDelay`, staying rounded until the halves meet.
const mergeSpring = spring.moderate;
const cornerDelay = 0.07;
// A boundary resolves after its motion finishes (merge → swap to one block;
// split → drop), driven by a duration timer rather than onAnimationComplete —
// framer skips that callback when an animation's target equals its current value
// (which spam-toggling produces), which would otherwise strand a half. The
// buffer biases late, by which point the halves have met/parted, so it's unseen.
const convergeMs = (mergeSpring.duration + cornerDelay) * 1000 + 80;
const splitMs = mergeSpring.duration * 1000 + 80;

// A selected-background block for one render. A run is normally one block; mid
// merge/split it is drawn as two abutting halves with sharp inner corners.
type Rect = { top: number; left: number; width: number; height: number };
export interface SelBlock extends Rect {
  key: string;
  radii: [number, number, number, number]; // tl, tr, br, bl
  instant: boolean; // skip the spring (the zero-shift swap, the split snap-in)
  exitInstant: boolean; // drop without the fade (absorbed half at the swap)
  delayCorners: boolean; // trail the corner straightening (merge converge)
  cornerDelay?: number; // optional per-block delay override
  opacity?: number; // override the hover-derived opacity (commit ghost = 0)
  // State a fresh block animates *from* on mount, so it springs into place
  // instead of snapping when continuity is lost (fast toggling) or the block is
  // inherently new (a split's lower half). Continuous blocks ignore it. Only
  // the extent along the merge axis is given; the rest is the block's own.
  enterFrom?: Partial<Rect> & { radii: [number, number, number, number] };
}

/** The way the items run: `y` for rows stacked in a column (the default),
 *  `x` for items side by side in a row. */
export type MergeAxis = "x" | "y";

// A contiguous run of selected/checked rows, with a stable id so Motion
// can morph it across renders rather than exit+re-enter.
export type Run = { start: number; end: number; id: number };

interface RunIds {
  runs: Run[];
  /** Row index → the id of the run it belongs to. */
  byRow: Map<number, number>;
  lastId: number;
}

/**
 * Groups sorted row indices into contiguous runs and ids them against the
 * previous grouping: a run reuses the id of the first of its rows that had
 * one, unless an earlier run already took it (after a split the upper run
 * keeps the id and the lower run gets a new one).
 */
function assignRunIds(
  sorted: readonly number[],
  prev: ReadonlyMap<number, number>,
  lastId: number
): RunIds {
  const spans: { start: number; end: number }[] = [];
  for (const idx of sorted) {
    const last = spans[spans.length - 1];
    if (last && idx === last.end + 1) last.end = idx;
    else spans.push({ start: idx, end: idx });
  }

  const usedIds = new Set<number>();
  const byRow = new Map<number, number>();
  const runs = spans.map((span) => {
    let stableId: number | null = null;
    for (let i = span.start; i <= span.end; i++) {
      const prevId = prev.get(i);
      if (prevId !== undefined && !usedIds.has(prevId)) {
        stableId = prevId;
        break;
      }
    }
    const id = stableId ?? ++lastId;
    usedIds.add(id);
    for (let i = span.start; i <= span.end; i++) byRow.set(i, id);
    return { ...span, id };
  });
  return { runs, byRow, lastId };
}

/**
 * Groups checked row indices into contiguous runs with ids that survive
 * re-renders: a run keeps its id while any of its rows was in a run last
 * render, so framer morphs a growing/shrinking block instead of swapping it.
 * Feed the result to useMergeSplitBlocks.
 */
export function useSelectionRuns(checkedIndices: readonly number[]): Run[] {
  const sorted = [...checkedIndices].sort((a, b) => a - b);
  const key = sorted.join(",");
  // The ids depend on the previous grouping, so it is kept as state and
  // advanced during render when the selection changes (React re-renders
  // with it before committing). Writing a ref here instead would make
  // rendering itself the side effect.
  const [ids, setIds] = useState(() => ({ key, ...assignRunIds(sorted, new Map(), 0) }));
  if (ids.key === key) return ids.runs;
  const next = { key, ...assignRunIds(sorted, ids.byRow, ids.lastId) };
  setIds(next);
  return next.runs;
}

// One in-flight merge or split; geometry is recomputed from the live runs each
// render so rapid toggles redirect instead of freezing.
interface Boundary {
  tid: number;
  kind: "merge" | "split";
  survivorId: number; // persisting run (merged run / split's upper run)
  otherId: number; // merge: absorbed run; split: new lower run
  gapIndex: number; // bridging/deselected row — where the halves meet
  phase: "converge" | "commit" | "splitIn" | "diverge";
}

// Two runs within `outer`, ordered, separated by exactly one row (a single-row
// bridge — the only shape a click can merge or split).
function bridgePair(outer: Run, runs: Run[]) {
  const inside = runs
    .filter((r) => r.start >= outer.start && r.end <= outer.end)
    .sort((a, b) => a.start - b.start);
  if (inside.length !== 2) return null;
  const [up, lo] = inside;
  return lo.start === up.end + 2 ? { up, lo, gap: up.end + 1 } : null;
}

// ── Merge / split boundary animation ─────────────────────────────
// When one unselected row bridges two selected runs, their inner edges glide to
// the bridging row's midpoint (facing corners straightening to sharp), then swap
// to one block with no visible motion — instead of the surviving block
// spring-growing over the whole union. Deselecting a middle row plays the
// inverse: snap into two abutting halves, then glide apart.
//
// Given the contiguous selection `runs` (with stable ids), the measured
// `itemRects`, and the corner radius `R` to round to, this returns the list of
// background blocks to paint — one per run, or two abutting halves for any run
// currently mid merge/split. Render them with <SelectionBackgrounds>.
// `axis` is the way the items run: halves meet along it, so a row of items
// (`x`) merges sideways the way a column of rows (`y`) merges up and down.
export function useMergeSplitBlocks(
  runs: Run[],
  itemRects: ItemRect[],
  R: number,
  axis: MergeAxis = "y"
): SelBlock[] {
  const [boundaries, setBoundaries] = useState<Boundary[]>([]);
  // The runs the last layout pass saw. State rather than a ref, because the
  // render reads it too (the split safety net below), and the pass updates
  // it in the same batch as the boundaries it found.
  const [prevRuns, setPrevRuns] = useState<Run[]>([]);
  const tidRef = useRef(0);
  const timersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const runsSig = runs.map((g) => `${g.id}:${g.start}-${g.end}`).join("|");

  // Detect merges/splits before paint (so the first frame already shows the
  // halves) and drop any boundary the latest selection invalidated (e.g. the
  // bridge row was toggled again mid-flight).
  useIsoLayoutEffect(() => {
    const prev = prevRuns;
    const cur = runs;
    const found: Boundary[] = [];
    for (const c of cur) {
      const p = bridgePair(c, prev); // two prev runs collapsed into one
      if (p && (c.id === p.up.id || c.id === p.lo.id))
        found.push({
          tid: ++tidRef.current,
          kind: "merge",
          survivorId: c.id,
          otherId: c.id === p.up.id ? p.lo.id : p.up.id,
          gapIndex: p.gap,
          phase: "converge",
        });
    }
    for (const p of prev) {
      const c = bridgePair(p, cur); // one prev run split into two
      if (c)
        found.push({
          tid: ++tidRef.current,
          kind: "split",
          survivorId: c.up.id,
          otherId: c.lo.id,
          gapIndex: c.gap,
          phase: "splitIn",
        });
    }
    setPrevRuns(cur.map((r) => ({ ...r })));
    // Resolve each new boundary after its motion window (merge → swap to one
    // block; split → drop), so an interrupted animation can't strand a half.
    for (const b of found) {
      timersRef.current.set(
        b.tid,
        setTimeout(() => {
          timersRef.current.delete(b.tid);
          setBoundaries((bs) =>
            bs.some((x) => x.tid === b.tid)
              ? bs.flatMap((x) =>
                  x.tid !== b.tid
                    ? [x]
                    : x.kind === "merge"
                    ? [{ ...x, phase: "commit" as const }]
                    : []
                )
              : bs
          );
        }, b.kind === "merge" ? convergeMs : splitMs)
      );
    }
    const stillValid = (b: Boundary) =>
      b.kind === "merge"
        ? cur.some(
            (c) =>
              c.id === b.survivorId &&
              b.gapIndex > c.start &&
              b.gapIndex < c.end
          )
        : cur.some((c) => c.id === b.survivorId && c.end === b.gapIndex - 1) &&
          cur.some((c) => c.id === b.otherId && c.start === b.gapIndex + 1);
    setBoundaries((active) => {
      // Cancel the resolve timer of any boundary the latest selection
      // invalidated — otherwise it sits in timersRef until firing as a no-op.
      // Clearing is idempotent, so a double-invoked updater is harmless.
      for (const b of active) {
        if (stillValid(b)) continue;
        const timer = timersRef.current.get(b.tid);
        if (timer !== undefined) {
          clearTimeout(timer);
          timersRef.current.delete(b.tid);
        }
      }
      return [...active.filter(stillValid), ...found];
    });
  }, [runsSig]);

  // Clear any pending timers on unmount.
  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  // Follow-up frame: a fresh split holds its abutting frame once then
  // diverges; a committed merge is dropped.
  useEffect(() => {
    if (!boundaries.some((b) => b.phase === "splitIn" || b.phase === "commit"))
      return;
    const frame = requestAnimationFrame(() =>
      setBoundaries((bs) =>
        bs.flatMap((b) =>
          b.phase === "commit"
            ? []
            : [{ ...b, phase: b.phase === "splitIn" ? "diverge" : b.phase }]
        )
      )
    );
    return () => cancelAnimationFrame(frame);
  }, [boundaries]);

  // Build the blocks to paint: one per run, overridden into abutting halves for
  // any run in an in-flight boundary.
  // Everything below is written along the merge axis: where a rect starts on
  // it, how far it runs, and the corners of the half before and after a seam.
  const sideways = axis === "x";
  const from = (r: Rect) => (sideways ? r.left : r.top);
  const span = (r: Rect) => (sideways ? r.width : r.height);
  const along = (start: number, length: number) =>
    sideways ? { left: start, width: length } : { top: start, height: length };
  const lead: SelBlock["radii"] = sideways ? [R, 0, 0, R] : [R, R, 0, 0];
  const trail: SelBlock["radii"] = sideways ? [0, R, R, 0] : [0, 0, R, R];
  const rectOf = (start: number, end: number): Rect | null => {
    const s = itemRects[start];
    const e = itemRects[end];
    if (!s || !e) return null;
    return sideways
      ? {
          top: Math.min(s.top, e.top),
          left: s.left,
          width: e.left + e.width - s.left,
          height: Math.max(s.height, e.height),
        }
      : {
          top: s.top,
          left: Math.min(s.left, e.left),
          width: Math.max(s.width, e.width),
          height: e.top + e.height - s.top,
        };
  };
  const blocks: SelBlock[] = [];
  for (const run of runs) {
    const r = rectOf(run.start, run.end);
    if (r)
      blocks.push({
        key: `sel-${run.id}`,
        ...r,
        radii: [R, R, R, R],
        instant: false,
        exitInstant: false,
        delayCorners: false,
      });
  }
  const byId = new Map(blocks.map((b) => [b.key, b]));
  for (const b of boundaries) {
    const gap = itemRects[b.gapIndex];
    const sv = byId.get(`sel-${b.survivorId}`);
    if (!gap || !sv) continue;
    const mid = from(gap) + span(gap) / 2;
    if (b.kind === "merge") {
      if (b.phase === "commit") {
        // Zero-shift swap: survivor jumps to the full union (already covered by
        // its first half + the absorbed second half). The absorbed half is held
        // one render at opacity 0 so removing it next render can't flash a
        // one-frame overlap with the now-full survivor.
        sv.instant = true;
        blocks.push({
          key: `sel-${b.otherId}`,
          top: sv.top,
          left: sv.left,
          width: sv.width,
          height: sv.height,
          ...along(mid, from(sv) + span(sv) - mid),
          radii: trail,
          instant: true,
          exitInstant: true,
          delayCorners: false,
          opacity: 0,
        });
        continue;
      }
      // converge: survivor → first half, absorbed run → second-half ghost,
      // inner corners straightening to sharp.
      // Slightly trail later merges while keeping a baseline and small cap.
      const mergeCornerDelay = Math.min(
        cornerDelay + 0.03,
        Math.max(cornerDelay, cornerDelay + (mid / Math.max(span(gap), 1)) * 0.002)
      );
      const end = from(sv) + span(sv);
      Object.assign(sv, along(from(sv), mid - from(sv)));
      sv.radii = lead;
      sv.delayCorners = true;
      sv.cornerDelay = mergeCornerDelay;
      blocks.push({
        key: `sel-${b.otherId}`,
        top: sv.top,
        left: sv.left,
        width: sv.width,
        height: sv.height,
        ...along(mid, end - mid),
        radii: trail,
        // Mount at full corners so a fresh ghost still animates the
        // straightening with the same delay as the survivor.
        enterFrom: { ...along(mid, end - mid), radii: [R, R, R, R] },
        instant: false,
        exitInstant: true,
        delayCorners: true,
        cornerDelay: mergeCornerDelay,
      });
    } else if (b.phase === "splitIn") {
      const lo = byId.get(`sel-${b.otherId}`);
      if (!lo) continue;
      // Pin both halves at the seam (identical to the single block); the
      // diverge render then springs them to their real rects.
      const end = from(lo) + span(lo);
      Object.assign(sv, along(from(sv), mid - from(sv)));
      sv.radii = lead;
      sv.instant = true;
      Object.assign(lo, along(mid, end - mid));
      lo.radii = trail;
      lo.instant = true;
      lo.enterFrom = { ...along(mid, end - mid), radii: trail };
    }
    // diverge: nothing to override — the steady blocks spring to their real
    // rects from the seam; the timer drops the boundary.
  }

  // Split safety net, pinned synchronously. The split boundary above is created
  // in a layout effect that runs *after* this render, so on the very frame a
  // split first appears its fresh lower half would mount at its final rect and
  // snap. Detecting the split here (previous runs vs current) and pinning both
  // halves at the seam guarantees the lower mounts on the seam regardless of
  // render/paint timing (the cause of the rapid-toggle snap).
  for (const p of prevRuns) {
    const c = bridgePair(p, runs);
    const gap = c && itemRects[c.gap];
    if (!c || !gap) continue;
    const mid = from(gap) + span(gap) / 2;
    const up = byId.get(`sel-${c.up.id}`);
    const lo = byId.get(`sel-${c.lo.id}`);
    if (!up || !lo) continue;
    const end = from(lo) + span(lo);
    Object.assign(up, along(from(up), mid - from(up)));
    up.radii = lead;
    up.instant = true;
    Object.assign(lo, along(mid, end - mid));
    lo.radii = trail;
    lo.instant = true;
    lo.enterFrom = { ...along(mid, end - mid), radii: trail };
  }

  return blocks;
}

// Renders the selected-background blocks produced by useMergeSplitBlocks — one
// per run, or two abutting halves mid merge/split. A block's own `opacity`
// override (e.g. the commit ghost) applies; otherwise blocks render fully
// opaque. Corners are driven numerically so merge/split can straighten and
// re-round individual corners.
export function SelectionBackgrounds({
  blocks,
  fast = false,
}: {
  blocks: SelBlock[];
  /** Edges on the fast spring, for a selection that follows the pointer
   *  (a drag down the boxes): the moderate one trailed a row behind. */
  fast?: boolean;
}) {
  const edge = fast ? spring.fast : mergeSpring;
  return (
    <AnimatePresence>
      {blocks.map((b) => {
        const corner = b.delayCorners
          ? { ...edge, delay: fast ? 0 : (b.cornerDelay ?? cornerDelay) }
          : edge;
        const opacity = b.opacity ?? 1;
        return (
          <motion.div
            key={b.key}
            aria-hidden
            // A name for whatever must move these with their items (a
            // table sliding its rows).
            data-slot="selection-fill"
            className="absolute bg-active pointer-events-none"
            initial={
              b.enterFrom
                ? {
                    opacity,
                    top: b.enterFrom.top ?? b.top,
                    left: b.enterFrom.left ?? b.left,
                    width: b.enterFrom.width ?? b.width,
                    height: b.enterFrom.height ?? b.height,
                    borderTopLeftRadius: b.enterFrom.radii[0],
                    borderTopRightRadius: b.enterFrom.radii[1],
                    borderBottomRightRadius: b.enterFrom.radii[2],
                    borderBottomLeftRadius: b.enterFrom.radii[3],
                  }
                : false
            }
            animate={{
              top: b.top,
              left: b.left,
              width: b.width,
              height: b.height,
              borderTopLeftRadius: b.radii[0],
              borderTopRightRadius: b.radii[1],
              borderBottomRightRadius: b.radii[2],
              borderBottomLeftRadius: b.radii[3],
              opacity,
            }}
            exit={{ opacity: 0, transition: b.exitInstant ? { duration: 0 } : mergeSpring.exit }}
            transition={
              b.instant
                ? { duration: 0 }
                : {
                    ...edge,
                    borderTopLeftRadius: corner,
                    borderTopRightRadius: corner,
                    borderBottomRightRadius: corner,
                    borderBottomLeftRadius: corner,
                    opacity: { duration: 0.08 },
                  }
            }
          />
        );
      })}
    </AnimatePresence>
  );
}
