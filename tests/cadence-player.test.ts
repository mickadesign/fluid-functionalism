import { describe, expect, it } from "vitest";
import {
  activeLine,
  formatTime,
  moveItem,
  pickNext,
  pickPrevious,
  resamplePeaks,
  scrubRate,
  seeded,
  spokenTime,
  swell,
} from "@/app/concepts/cadence/logic";
import { Engine } from "@/app/concepts/cadence/engine";
import {
  TRACKS,
  layersAt,
  lyricStarts,
  trackCover,
  trackDuration,
  trackPeaks,
} from "@/app/concepts/cadence/tracks";

const order = ["a", "b", "c", "d"];
const none = new Set<string>();

describe("formatTime", () => {
  it("pads seconds and adds hours only when there are some", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(7.9)).toBe("0:07");
    expect(formatTime(222)).toBe("3:42");
    expect(formatTime(3729)).toBe("1:02:09");
  });
  it("reads a bad value as 0:00", () => {
    expect(formatTime(-3)).toBe("0:00");
    expect(formatTime(NaN)).toBe("0:00");
  });
  it("speaks a time as minutes and seconds", () => {
    expect(spokenTime(0)).toBe("0 seconds");
    expect(spokenTime(61)).toBe("1 minute 1 second");
    expect(spokenTime(120)).toBe("2 minutes");
  });
});

describe("pickNext", () => {
  const base = { order, shuffle: false, repeat: "off" as const, played: none };
  it("follows the queue", () => {
    expect(pickNext({ ...base, currentId: "b", auto: true })).toBe("c");
  });
  it("stops after the last track when it plays out", () => {
    expect(pickNext({ ...base, currentId: "d", auto: true })).toBeNull();
  });
  it("wraps when Next is pressed on the last track", () => {
    expect(pickNext({ ...base, currentId: "d", auto: false })).toBe("a");
  });
  it("wraps when the queue repeats", () => {
    expect(pickNext({ ...base, repeat: "all", currentId: "d", auto: true })).toBe("a");
  });
  it("repeats one track only when it plays out", () => {
    expect(pickNext({ ...base, repeat: "one", currentId: "b", auto: true })).toBe("b");
    expect(pickNext({ ...base, repeat: "one", currentId: "b", auto: false })).toBe("c");
  });
  it("shuffles through every track before any comes up twice", () => {
    const random = seeded(4);
    const played = new Set<string>();
    let current = "a";
    const seen = [current];
    for (let i = 0; i < order.length - 1; i++) {
      played.add(current);
      const next = pickNext({ order, currentId: current, shuffle: true, repeat: "off", played, auto: true, random });
      expect(next).not.toBeNull();
      current = next!;
      seen.push(current);
    }
    expect(new Set(seen).size).toBe(order.length);
    played.add(current);
    expect(pickNext({ order, currentId: current, shuffle: true, repeat: "off", played, auto: true, random })).toBeNull();
    expect(pickNext({ order, currentId: current, shuffle: true, repeat: "all", played, auto: true, random })).not.toBe(current);
  });
});

describe("pickPrevious", () => {
  it("goes back through what played, then through the queue", () => {
    expect(pickPrevious(order, "c", ["a"])).toBe("a");
    expect(pickPrevious(order, "c", [])).toBe("b");
    expect(pickPrevious(order, "a", [])).toBe("d");
  });
  it("skips a history entry that left the queue", () => {
    expect(pickPrevious(order, "c", ["gone"])).toBe("b");
  });
});

describe("moveItem", () => {
  it("moves by a number of places and stops at the ends", () => {
    expect(moveItem(order, 2, -1)).toEqual(["a", "c", "b", "d"]);
    expect(moveItem(order, 0, -1)).toEqual(order);
    expect(moveItem(order, 1, 9)).toEqual(["a", "c", "d", "b"]);
  });
  it("returns a new list", () => {
    expect(moveItem(order, 0, 0)).not.toBe(order);
  });
});

describe("the scrubber's math", () => {
  it("keeps the loudest sample of each slice", () => {
    expect(resamplePeaks([0.1, 0.9, 0.2, 0.3], 2)).toEqual([0.9, 0.3]);
    expect(resamplePeaks([0.5], 3)).toEqual([0.5, 0.5, 0.5]);
    expect(resamplePeaks([], 3)).toEqual([]);
  });
  it("slows a drag as the pointer leaves the track", () => {
    expect(scrubRate(0)).toBe(1);
    expect(scrubRate(-60)).toBe(0.5);
    expect(scrubRate(200)).toBe(0.25);
  });
  it("swells most under the pointer and not at all far away", () => {
    expect(swell(0)).toBe(1);
    expect(swell(14)).toBeLessThan(swell(4));
    expect(swell(80)).toBeLessThan(0.001);
  });
  it("finds the line being sung", () => {
    const starts = [4, 8, 15];
    expect(activeLine(starts, 0)).toBe(-1);
    expect(activeLine(starts, 4)).toBe(0);
    expect(activeLine(starts, 14.9)).toBe(1);
    expect(activeLine(starts, 99)).toBe(2);
  });
});

describe("tracks", () => {
  it("draws the same cover and waveform every time", () => {
    for (const track of TRACKS) {
      expect(trackCover(track)).toMatch(/^data:image\/svg\+xml,/);
      const peaks = trackPeaks(track);
      expect(peaks).toHaveLength(160);
      expect(Math.min(...peaks)).toBeGreaterThan(0);
      expect(Math.max(...peaks)).toBeLessThanOrEqual(1);
    }
  });
  it("has unique ids and lyrics that start inside the track, in order", () => {
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length);
    for (const track of TRACKS) {
      const starts = lyricStarts(track);
      expect([...starts].sort((a, b) => a - b)).toEqual(starts);
      expect(starts[starts.length - 1]).toBeLessThan(trackDuration(track));
    }
  });
  it("opens and closes on the pad alone", () => {
    const track = TRACKS[0];
    expect(layersAt(track, 0).bass).toBe(false);
    expect(layersAt(track, Math.floor(track.bars * 0.3)).bass).toBe(true);
    expect(layersAt(track, track.bars - 1).drums).toBe(false);
  });
});

// No AudioContext in this environment: the engine keeps time by itself.
describe("Engine without audio", () => {
  it("holds its place while paused and clamps a seek", () => {
    const engine = new Engine();
    engine.load(TRACKS[0]);
    expect(engine.getTime()).toBe(0);
    engine.seek(30);
    expect(engine.getTime()).toBe(30);
    engine.seek(1e6);
    expect(engine.getTime()).toBe(trackDuration(TRACKS[0]));
    engine.seek(-5);
    expect(engine.getTime()).toBe(0);
    expect(engine.audible).toBe(false);
    engine.dispose();
  });
  it("starts over when Play is pressed at the end", () => {
    const engine = new Engine();
    engine.load(TRACKS[0], trackDuration(TRACKS[0]));
    engine.play();
    expect(engine.isPlaying).toBe(true);
    expect(engine.getTime()).toBeLessThan(1);
    engine.pause();
    expect(engine.isPlaying).toBe(false);
    engine.dispose();
  });
  it("calls onEnded when a track plays out", async () => {
    const engine = new Engine();
    let ended = 0;
    engine.onEnded = () => ended++;
    engine.load(TRACKS[0], trackDuration(TRACKS[0]) - 0.05);
    engine.play();
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(ended).toBe(1);
    expect(engine.isPlaying).toBe(false);
    engine.dispose();
  });
});
