// The player's rules, as pure functions: what plays next, how a drag maps to
// a time, how a waveform fits a width. No React and no audio, so every rule
// here has a test (tests/cadence-player.test.ts).

export type RepeatMode = "off" | "all" | "one";

/** 0:07, 3:42, 1:02:09. Negative and NaN read as 0:00. */
export function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** "1 minute 2 seconds", for a screen reader: "1:02" reads as a clock time. */
export function spokenTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (m > 0) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
  if (s > 0 || m === 0) parts.push(`${s} second${s === 1 ? "" : "s"}`);
  return parts.join(" ");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** A seeded random source (mulberry32): the same seed draws the same cover,
 *  waveform and melody on the server, the client and the next visit. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fits a waveform to a number of bars. Each bar takes the loudest sample in
 * its slice, so a short peak survives being drawn narrow instead of being
 * averaged away.
 */
export function resamplePeaks(peaks: readonly number[], count: number): number[] {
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

/**
 * How fast a drag scrubs, by how far the pointer has moved off the track.
 * On the track a drag follows the pointer; pulled away, the same movement
 * covers half, then a quarter of the time, for landing on an exact second.
 */
export function scrubRate(distance: number): 1 | 0.5 | 0.25 {
  const d = Math.abs(distance);
  if (d < 48) return 1;
  if (d < 112) return 0.5;
  return 0.25;
}

/** How much a bar swells for a pointer `distance` px away: 1 under the
 *  pointer, fading to 0 about 3 bars out on each side. */
export function swell(distance: number, radius = 14): number {
  return Math.exp(-(distance * distance) / (2 * radius * radius));
}

export interface NextInput {
  /** Track ids in queue order. */
  order: readonly string[];
  currentId: string;
  shuffle: boolean;
  repeat: RepeatMode;
  /** Ids already played since shuffle last ran out. */
  played: ReadonlySet<string>;
  /** True when the track ran out by itself, false when Next was pressed.
   *  Only a track that ends by itself repeats under `one`. */
  auto: boolean;
  random?: () => number;
}

/**
 * The track that follows the current one, or null when the queue is over.
 * Shuffle draws from what has not played yet, so nothing comes up twice
 * before everything has come up once.
 */
export function pickNext({
  order,
  currentId,
  shuffle,
  repeat,
  played,
  auto,
  random = Math.random,
}: NextInput): string | null {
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
export const RESTART_AFTER = 3;

export function pickPrevious(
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
export function moveItem<T>(list: readonly T[], from: number, delta: number): T[] {
  const to = clamp(from + delta, 0, list.length - 1);
  if (from < 0 || from >= list.length || to === from) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** The line being sung at `time`: the last one that has started. -1 before
 *  the first line. */
export function activeLine(starts: readonly number[], time: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= time) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}
