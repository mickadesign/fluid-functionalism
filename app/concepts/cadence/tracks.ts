import { seeded } from "./logic";

// ---------------------------------------------------------------------------
// The 6 tracks. None of them is a file: each is a short score (a key, a
// tempo, 4 chords and a shape) that the engine plays with oscillators, and
// that the cover and the waveform are drawn from. The waveform is the song's
// actual shape: it rises where the bass comes in and thins out where the
// score does.
// ---------------------------------------------------------------------------

export interface Lyric {
  /** The bar the line starts on. */
  bar: number;
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  /** MIDI note of the key's root. */
  root: number;
  /** The scale, as semitones above the root. */
  scale: readonly number[];
  /** One chord per bar, as a scale degree, looped. */
  progression: readonly number[];
  bars: number;
  seed: number;
  /** Cover colors: background, then 3 lights. */
  colors: readonly [string, string, string, string];
  lyrics: readonly Lyric[];
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

export const TRACKS: readonly Track[] = [
  {
    id: "low-tide",
    title: "Low Tide",
    artist: "Marée",
    bpm: 84,
    root: 50,
    scale: DORIAN,
    progression: [0, 3, 5, 4],
    bars: 56,
    seed: 11,
    colors: ["#0f2a3d", "#2f80a8", "#7fd1c7", "#f2c49b"],
    lyrics: [
      { bar: 8, text: "The harbor empties out by six" },
      { bar: 10, text: "The boats lean over in the sand" },
      { bar: 14, text: "You walk as far as it will let you" },
      { bar: 16, text: "And call it yours, this borrowed land" },
      { bar: 20, text: "Low tide, low tide" },
      { bar: 22, text: "Everything it hid is here" },
      { bar: 24, text: "Low tide, low tide" },
      { bar: 26, text: "Stay until it disappears" },
      { bar: 36, text: "The rope still holds what it was tied to" },
      { bar: 38, text: "The light goes amber, then goes thin" },
      { bar: 42, text: "Low tide, low tide" },
      { bar: 44, text: "Stand here while it comes back in" },
    ],
  },
  {
    id: "paper-lanterns",
    title: "Paper Lanterns",
    artist: "Odile Vance",
    bpm: 104,
    root: 53,
    scale: MAJOR,
    progression: [0, 4, 5, 3],
    bars: 72,
    seed: 23,
    colors: ["#3a1420", "#e2574c", "#f6a45c", "#ffe2a8"],
    lyrics: [
      { bar: 8, text: "We strung them up along the wire" },
      { bar: 10, text: "One for every year so far" },
      { bar: 12, text: "Yours went out before the others" },
      { bar: 14, text: "You said that's just the way they are" },
      { bar: 18, text: "Paper lanterns, hold your light" },
      { bar: 20, text: "It's only wind, it's only night" },
      { bar: 22, text: "Paper lanterns, thin as breath" },
      { bar: 24, text: "Nobody's counting what is left" },
      { bar: 38, text: "The table's cleared, the street is quiet" },
      { bar: 40, text: "Somebody's laughing two doors down" },
      { bar: 46, text: "Paper lanterns, hold your light" },
      { bar: 48, text: "It's only wind, it's only night" },
      { bar: 54, text: "One for every year so far" },
      { bar: 58, text: "One more, and here we are" },
    ],
  },
  {
    id: "northbound",
    title: "Northbound",
    artist: "Halden",
    bpm: 118,
    root: 45,
    scale: MINOR,
    progression: [0, 5, 2, 6],
    bars: 96,
    seed: 37,
    colors: ["#101425", "#3b4cca", "#8b6cf0", "#59d3f5"],
    lyrics: [
      { bar: 12, text: "Six hours of the same white line" },
      { bar: 16, text: "The radio gave up at nine" },
      { bar: 20, text: "I count the exits I don't take" },
      { bar: 24, text: "Northbound, wide awake" },
      { bar: 36, text: "Northbound, keep it steady" },
      { bar: 40, text: "The cold comes when it's ready" },
      { bar: 60, text: "A town, a pump, a yellow sign" },
      { bar: 64, text: "Somebody's porch light, same as mine" },
      { bar: 72, text: "Northbound, keep it steady" },
      { bar: 76, text: "I'm almost there already" },
    ],
  },
  {
    id: "glasshouse",
    title: "Glasshouse",
    artist: "Odile Vance",
    bpm: 92,
    root: 55,
    scale: LYDIAN,
    progression: [0, 1, 5, 4],
    bars: 60,
    seed: 41,
    colors: ["#11301f", "#3f9d6b", "#b8e07a", "#f4f1c9"],
    lyrics: [
      { bar: 8, text: "Everything in here leans east" },
      { bar: 10, text: "Toward the hour the sun gets in" },
      { bar: 14, text: "You water what you can't pronounce" },
      { bar: 16, text: "And read the labels back again" },
      { bar: 22, text: "Glasshouse, warm in March" },
      { bar: 24, text: "The whole world on the other side" },
      { bar: 26, text: "Glasshouse, fogged with breath" },
      { bar: 28, text: "Nothing in here has to hide" },
      { bar: 40, text: "Glasshouse, warm in March" },
      { bar: 44, text: "Leave the door, leave it wide" },
    ],
  },
  {
    id: "slow-signal",
    title: "Slow Signal",
    artist: "Tessellate",
    bpm: 76,
    root: 48,
    scale: MINOR,
    progression: [0, 3, 6, 5],
    bars: 48,
    seed: 53,
    colors: ["#1f1a17", "#a8623c", "#e0b07a", "#6f8f8a"],
    lyrics: [
      { bar: 6, text: "Your message took the long way round" },
      { bar: 8, text: "It reached me somewhere past the hills" },
      { bar: 12, text: "Three words, and none of them were new" },
      { bar: 14, text: "I read them standing, standing still" },
      { bar: 20, text: "Slow signal, one bar" },
      { bar: 22, text: "Say it again from where you are" },
      { bar: 32, text: "Slow signal, one bar" },
      { bar: 34, text: "It's fine, it's fine, it got this far" },
    ],
  },
  {
    id: "afterimage",
    title: "Afterimage",
    artist: "Halden",
    bpm: 110,
    root: 52,
    scale: DORIAN,
    progression: [0, 2, 3, 6],
    bars: 80,
    seed: 67,
    colors: ["#24102e", "#c2418f", "#f08a5d", "#6fc3df"],
    lyrics: [
      { bar: 10, text: "Close your eyes and it's still there" },
      { bar: 12, text: "The window, burned in green and white" },
      { bar: 16, text: "You only see it looking elsewhere" },
      { bar: 18, text: "It only holds without the light" },
      { bar: 24, text: "Afterimage, don't you move" },
      { bar: 28, text: "I've got nothing left to prove" },
      { bar: 48, text: "The room comes back a little slower" },
      { bar: 52, text: "The colors settle where they were" },
      { bar: 60, text: "Afterimage, don't you move" },
      { bar: 64, text: "Stay a second, stay a blur" },
    ],
  },
];

export const STEPS_PER_BAR = 16;

export function barDuration(track: Track): number {
  return (4 * 60) / track.bpm;
}

export function trackDuration(track: Track): number {
  return track.bars * barDuration(track);
}

export interface Layers {
  pad: number;
  arp: boolean;
  bass: boolean;
  drums: boolean;
}

/**
 * What plays in a bar. Every song has the same shape: the pad alone, the
 * arpeggio joining, the full band, a break without the low end, the band
 * again, and the pad alone to close.
 */
export function layersAt(track: Track, bar: number): Layers {
  const p = bar / track.bars;
  if (p < 0.125) return { pad: 0.7 + p * 2.4, arp: false, bass: false, drums: false };
  if (p < 0.25) return { pad: 1, arp: true, bass: false, drums: false };
  if (p < 0.5) return { pad: 1, arp: true, bass: true, drums: true };
  if (p < 0.625) return { pad: 1, arp: true, bass: false, drums: false };
  if (p < 0.9) return { pad: 1, arp: true, bass: true, drums: true };
  return { pad: 1 - (p - 0.9) * 5, arp: false, bass: false, drums: false };
}

const PEAK_COUNT = 160;
const peakCache = new Map<string, number[]>();

/** The track's loudness over time, 160 samples from 0 to 1. Drawn from the
 *  score: a bar with the full band stands taller than the pad alone, and the
 *  first beat of a bar taller than the rest. */
export function trackPeaks(track: Track): number[] {
  const cached = peakCache.get(track.id);
  if (cached) return cached;
  const random = seeded(track.seed * 7919);
  const peaks: number[] = [];
  let drift = 0.5;
  for (let i = 0; i < PEAK_COUNT; i++) {
    const position = (i / PEAK_COUNT) * track.bars;
    const bar = Math.floor(position);
    const inBar = position - bar;
    const layers = layersAt(track, bar);
    let level = 0.2 * layers.pad;
    if (layers.arp) level += 0.16;
    if (layers.bass) level += 0.22;
    if (layers.drums) level += 0.14;
    // A slow wander so neighbouring bars differ, a quick one so no 2
    // samples match, and the downbeat on top.
    drift = drift * 0.5 + random() * 0.5;
    const grain = 0.7 + random() * 0.6;
    const accent = layers.drums ? (1 - inBar) * (1 - inBar) * 0.2 : 0;
    peaks.push(Math.min(1, Math.max(0.07, level * (0.3 + drift * 1.4) * grain + accent)));
  }
  peakCache.set(track.id, peaks);
  return peaks;
}

const coverCache = new Map<string, string>();

/** The cover, as an SVG data URL: 3 soft lights on a dark ground, placed by
 *  the track's seed. One string serves the player, the queue and the
 *  system's media controls. */
export function trackCover(track: Track): string {
  const cached = coverCache.get(track.id);
  if (cached) return cached;
  const random = seeded(track.seed);
  const [ground, a, b, c] = track.colors;
  const light = (color: string, radius: number) => {
    const x = Math.round(60 + random() * 280);
    const y = Math.round(60 + random() * 280);
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`;
  };
  const ringX = Math.round(120 + random() * 160);
  const ringY = Math.round(120 + random() * 160);
  const rings = [44, 78, 112]
    .map(
      (r, i) =>
        `<circle cx="${ringX}" cy="${ringY}" r="${r}" fill="none" stroke="#fff" stroke-opacity="${0.5 - i * 0.14}" stroke-width="1.5"/>`
    )
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` +
    `<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="46"/></filter></defs>` +
    `<rect width="400" height="400" fill="${ground}"/>` +
    `<g filter="url(#b)">${light(a, 150)}${light(b, 120)}${light(c, 90)}</g>` +
    rings +
    `</svg>`;
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  coverCache.set(track.id, url);
  return url;
}

export function lyricStarts(track: Track): number[] {
  const bar = barDuration(track);
  return track.lyrics.map((line) => line.bar * bar);
}
