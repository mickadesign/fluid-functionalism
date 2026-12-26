// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  MusicPlayer,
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
  type MusicPlayerTrack,
  type MusicPlayerView,
} from "@/registry/default/music-player";
import { DEMO_TRACKS } from "@/lib/docs/music-player-tracks";

/** A repeatable random, so the shuffle test draws the same order every run. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
    const starts = [4, 8, 15].map((time) => ({ time, text: "" }));
    expect(activeLine(starts, 0)).toBe(-1);
    expect(activeLine(starts, 4)).toBe(0);
    expect(activeLine(starts, 14.9)).toBe(1);
    expect(activeLine(starts, 99)).toBe(2);
  });
});


describe("reconcileOrder", () => {
  it("keeps a reordered queue through a tracks change and adds new tracks last", () => {
    expect(reconcileOrder(["c", "a", "b"], ["a", "b", "c", "d"])).toEqual(["c", "a", "b", "d"]);
    expect(reconcileOrder(["c", "a", "b"], ["a", "c"])).toEqual(["c", "a"]);
  });
});

describe("demo tracks", () => {
  it("are 6 tracks with files, covers, peaks from 0 to 1 and lyrics in time order", () => {
    expect(DEMO_TRACKS).toHaveLength(6);
    expect(new Set(DEMO_TRACKS.map((t) => t.id)).size).toBe(6);
    for (const track of DEMO_TRACKS) {
      expect(track.src).toBe(`/music-player/${track.id}.mp3`);
      expect(track.cover).toBe(`/music-player/${track.id}.svg`);
      expect(track.peaks!.length).toBe(160);
      for (const peak of track.peaks!) expect(peak > 0 && peak <= 1).toBe(true);
      const times = track.lyrics!.map((l) => l.time);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      expect(times[times.length - 1]).toBeLessThan(track.duration!);
    }
  });
});

// jsdom has an <audio> element that cannot play. These stand in for the
// parts the player calls and record what it asked for.
const TRACKS: MusicPlayerTrack[] = [
  { id: "a", title: "Alpha", artist: "One", src: "/a.mp3", duration: 100, lyrics: [{ time: 5, text: "First line" }] },
  { id: "b", title: "Bravo", artist: "Two", src: "/b.mp3", duration: 200 },
  { id: "c", title: "Charlie", src: "/c.mp3", duration: 300 },
];

let playSpy: ReturnType<typeof vi.spyOn>;
let pauseSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  playSpy = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  pauseSpy = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const audio = () => document.querySelector("audio") as HTMLAudioElement;
const player = () => screen.getByRole("region", { name: "Music player" });
const key = (k: string, init: object = {}) => fireEvent.keyDown(player(), { key: k, ...init });
const button = (name: string) => screen.getByRole("button", { name });

describe("MusicPlayer", () => {
  it("starts on the first track, in the card view, paused", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    expect(player().getAttribute("data-view")).toBe("card");
    expect(audio().getAttribute("src")).toBe("/a.mp3");
    expect(button("Play")).toBeTruthy();
    expect(screen.getByRole("slider", { name: "Seek in Alpha" }).getAttribute("aria-valuemax")).toBe("100");
  });

  it("plays and pauses from the button and from Space or K", () => {
    const onPlayingChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} onPlayingChange={onPlayingChange} />);
    fireEvent.click(button("Play"));
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(onPlayingChange).toHaveBeenLastCalledWith(true);
    expect(button("Pause")).toBeTruthy();
    key("k");
    expect(pauseSpy).toHaveBeenCalled();
    expect(onPlayingChange).toHaveBeenLastCalledWith(false);
    key(" ");
    expect(onPlayingChange).toHaveBeenLastCalledWith(true);
  });

  it("goes back to Play when the browser refuses to start", async () => {
    playSpy.mockImplementation(() => Promise.reject(new DOMException("blocked", "NotAllowedError")));
    render(<MusicPlayer tracks={TRACKS} />);
    await act(async () => {
      fireEvent.click(button("Play"));
    });
    expect(button("Play")).toBeTruthy();
  });

  it("moves through the queue with Next and Previous and wraps at the end", () => {
    const onTrackChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} onTrackChange={onTrackChange} />);
    fireEvent.click(button("Next track"));
    expect(audio().getAttribute("src")).toBe("/b.mp3");
    expect(onTrackChange).toHaveBeenLastCalledWith(TRACKS[1]);
    key("ArrowRight", { shiftKey: true });
    expect(audio().getAttribute("src")).toBe("/c.mp3");
    fireEvent.click(button("Next track"));
    expect(audio().getAttribute("src")).toBe("/a.mp3");
    fireEvent.click(button("Previous track"));
    expect(audio().getAttribute("src")).toBe("/c.mp3");
  });

  it("plays the next track when one ends, and stops after the last", () => {
    render(<MusicPlayer tracks={TRACKS} defaultTrackId="b" />);
    fireEvent.click(button("Play"));
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe("/c.mp3");
    expect(button("Pause")).toBeTruthy();
    expect(playSpy).toHaveBeenCalledTimes(2);
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe("/a.mp3");
    expect(button("Play")).toBeTruthy();
  });

  it("repeats the track that ends when repeat is one", () => {
    render(<MusicPlayer tracks={TRACKS} defaultRepeat="one" />);
    fireEvent.click(button("Play"));
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe("/a.mp3");
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(button("Pause")).toBeTruthy();
  });

  it("follows a controlled trackId", () => {
    function Host() {
      const [id, setId] = useState("a");
      return (
        <>
          <button onClick={() => setId("c")}>pick c</button>
          <MusicPlayer tracks={TRACKS} trackId={id} onTrackChange={(t) => setId(t.id)} />
        </>
      );
    }
    render(<Host />);
    fireEvent.click(screen.getByText("pick c"));
    expect(audio().getAttribute("src")).toBe("/c.mp3");
    fireEvent.click(button("Next track"));
    expect(audio().getAttribute("src")).toBe("/a.mp3");
  });

  it("uses the length the file reports over the one it was given", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    Object.defineProperty(audio(), "duration", { configurable: true, value: 123.4 });
    fireEvent.loadedMetadata(audio());
    expect(screen.getByRole("slider", { name: "Seek in Alpha" }).getAttribute("aria-valuemax")).toBe("123");
  });

  it("seeks from the scrubber's keys", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    Object.defineProperty(audio(), "readyState", { configurable: true, value: 4 });
    const slider = screen.getByRole("slider", { name: "Seek in Alpha" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(audio().currentTime).toBe(5);
    expect(slider.getAttribute("aria-valuetext")).toBe("5 seconds of 1 minute 40 seconds");
    fireEvent.keyDown(slider, { key: "PageUp" });
    expect(audio().currentTime).toBe(35);
    fireEvent.keyDown(slider, { key: "Home" });
    expect(audio().currentTime).toBe(0);
  });

  it("sets the volume squared, and mutes with M", () => {
    render(<MusicPlayer tracks={TRACKS} defaultVolume={0.5} />);
    expect(audio().volume).toBeCloseTo(0.25);
    key("m");
    expect(audio().volume).toBe(0);
    key("m");
    expect(audio().volume).toBeCloseTo(0.25);
    key("ArrowUp");
    expect(audio().volume).toBeCloseTo(0.55 * 0.55);
  });

  it("likes the current track and reports every liked id", () => {
    const onLikedChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} defaultLiked={["c"]} onLikedChange={onLikedChange} />);
    const like = button("Like");
    expect(like.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(like);
    expect(onLikedChange).toHaveBeenLastCalledWith(["c", "a"]);
    expect(button("Like").getAttribute("aria-pressed")).toBe("true");
  });

  it("has no heart when likeable is off", () => {
    render(<MusicPlayer tracks={TRACKS} likeable={false} />);
    expect(screen.queryByRole("button", { name: "Like" })).toBeNull();
  });

  it("changes view from its buttons and keys, and reports it", () => {
    const onViewChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} onViewChange={onViewChange} />);
    key("q");
    expect(player().getAttribute("data-view")).toBe("full");
    expect(onViewChange).toHaveBeenLastCalledWith("full");
    expect(screen.getByRole("list", { name: "Queue" })).toBeTruthy();
    key("Escape");
    expect(player().getAttribute("data-view")).toBe("card");
    key("Escape");
    expect(player().getAttribute("data-view")).toBe("mini");
    fireEvent.click(button("Open player, Alpha by One"));
    expect(player().getAttribute("data-view")).toBe("card");
  });

  it("stays in the view a controlled prop holds", () => {
    function Host() {
      const [view, setView] = useState<MusicPlayerView>("mini");
      return (
        <>
          <button onClick={() => setView("full")}>open</button>
          <MusicPlayer tracks={TRACKS} view={view} onViewChange={() => {}} />
        </>
      );
    }
    render(<Host />);
    fireEvent.click(button("Open player, Alpha by One"));
    expect(player().getAttribute("data-view")).toBe("mini");
    fireEvent.click(screen.getByText("open"));
    expect(player().getAttribute("data-view")).toBe("full");
  });

  it("plays the row picked from the queue", () => {
    render(<MusicPlayer tracks={TRACKS} defaultView="full" />);
    const rows = screen.getByRole("list", { name: "Queue" }).querySelectorAll("li");
    expect(rows).toHaveLength(3);
    fireEvent.click(rows[2].querySelector("button")!);
    expect(audio().getAttribute("src")).toBe("/c.mp3");
    expect(rows[2].getAttribute("aria-current")).toBe("true");
    expect(playSpy).toHaveBeenCalled();
  });

  it("reorders the queue from a grip's arrow keys", () => {
    const onTracksChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} defaultView="full" onTracksChange={onTracksChange} />);
    fireEvent.keyDown(button("Reorder Alpha"), { key: "ArrowDown" });
    expect(onTracksChange).toHaveBeenLastCalledWith([TRACKS[1], TRACKS[0], TRACKS[2]]);
    // Next now follows the new order.
    fireEvent.click(button("Next track"));
    expect(audio().getAttribute("src")).toBe("/c.mp3");
  });

  it("has no grips when reorderable is off", () => {
    render(<MusicPlayer tracks={TRACKS} defaultView="full" reorderable={false} />);
    expect(screen.queryByRole("button", { name: "Reorder Alpha" })).toBeNull();
  });

  it("drops the queue controls for 1 track and the lyrics for none", () => {
    render(<MusicPlayer tracks={[TRACKS[1]]} defaultView="full" />);
    // Nothing for the panel to show: full is the card.
    expect(player().getAttribute("data-view")).toBe("card");
    expect(screen.queryByRole("button", { name: "Next track" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Queue" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Lyrics" })).toBeNull();
  });

  it("seeks to a clicked lyric and starts playing", () => {
    render(<MusicPlayer tracks={TRACKS} defaultView="full" defaultPanel="lyrics" />);
    Object.defineProperty(audio(), "readyState", { configurable: true, value: 4 });
    fireEvent.click(screen.getByRole("button", { name: "First line" }));
    expect(audio().currentTime).toBe(5);
    expect(playSpy).toHaveBeenCalled();
  });

  it("says so when a file cannot be played", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    fireEvent.click(button("Play"));
    fireEvent.error(audio());
    expect(button("Play")).toBeTruthy();
    expect(screen.getByText("Alpha cannot be played")).toBeTruthy();
  });

  it("leaves keys typed with a modifier to the browser", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    key("r", { metaKey: true });
    key("k", { ctrlKey: true });
    expect(playSpy).not.toHaveBeenCalled();
  });

  it("renders nothing without tracks", () => {
    const { container } = render(<MusicPlayer tracks={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
