// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  MusicPlayer,
  activeLine,
  formatTime,
  moveItem,
  pickNext,
  pickPrevious,
  pullFrom,
  reconcileOrder,
  resamplePeaks,
  scrubRate,
  spokenTime,
  type MusicPlayerTrack,
  type MusicPlayerView,
} from "@/registry/default/music-player";
import { SizeProvider } from "@/lib/size-context";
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
  it("are 12 tracks with files, covers, peaks from 0 to 1 and lyrics in time order", () => {
    expect(DEMO_TRACKS).toHaveLength(12);
    expect(new Set(DEMO_TRACKS.map((t) => t.id)).size).toBe(12);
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
    render(<MusicPlayer tracks={TRACKS} />);
    fireEvent.click(button("Repeat: off"));
    fireEvent.click(button("Repeat: queue"));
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

  describe("the second row", () => {
    const more = () => document.querySelector("[data-music-player-part=more]");
    const bare = TRACKS.map((t) => ({ ...t, lyrics: undefined }));

    it("holds Volume, Lyrics and Queue above 4 buttons", () => {
      render(<MusicPlayer tracks={TRACKS} />);
      const names = [...more()!.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"));
      expect(names).toEqual(["Lyrics", "Queue", "Volume"]);
    });

    it("goes away at 4 buttons or fewer", () => {
      render(<MusicPlayer tracks={bare} remotePlayback={false} />);
      expect(more()).toBeNull();
      expect(screen.getByRole("button", { name: "Volume" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Queue" })).toBeTruthy();
      cleanup();
      render(<MusicPlayer tracks={bare} volumeControl={false} />);
      expect(more()).toBeNull();
    });
  });

  it("puts every icon button in a group with 1 hover", () => {
    for (const view of ["compact", "card"] as const) {
      const { container } = render(<MusicPlayer tracks={TRACKS} view={view} />);
      const groups = [...container.querySelectorAll("[data-music-player-group]")];
      expect(groups.length).toBe(view === "card" ? 5 : 3);
      for (const name of ["Like", "Shuffle", "Repeat: off"]) {
        expect(button(name).closest("[data-music-player-group]")).toBeTruthy();
      }
      cleanup();
    }
  });

  it("has no volume button or keys with volumeControl off", () => {
    render(<MusicPlayer tracks={TRACKS} defaultVolume={0.5} volumeControl={false} />);
    expect(screen.queryByRole("button", { name: "Volume" })).toBeNull();
    key("m");
    key("ArrowUp");
    expect(audio().volume).toBeCloseTo(0.25);
  });

  it("opens the volume slider from its button, and Escape closes only the slider", async () => {
    render(<MusicPlayer tracks={TRACKS} defaultVolume={0.5} />);
    const button = screen.getByRole("button", { name: "Volume" });
    expect(screen.queryByRole("slider", { name: "Volume" })).toBeNull();
    fireEvent.click(button);
    const slider = await screen.findByRole("slider", { name: "Volume" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(audio().volume).toBeCloseTo(0.51 * 0.51);
    key("Escape");
    await waitFor(() => expect(screen.queryByRole("slider", { name: "Volume" })).toBeNull());
    expect(player().getAttribute("data-view")).toBe("card");
  });

  it("steps through its sizes from the handle", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    const handle = screen.getByRole("slider", { name: "Player size" });
    expect(handle.getAttribute("aria-valuetext")).toBe("Card");
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(player().getAttribute("data-view")).toBe("compact");
    expect(screen.getByRole("button", { name: "Shuffle" })).toBeTruthy();
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(player().getAttribute("data-view")).toBe("mini");
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(player().getAttribute("data-view")).toBe("mini");
    fireEvent.keyDown(handle, { key: "End" });
    expect(player().getAttribute("data-view")).toBe("card");
    // The arrows on the handle leave the volume alone.
    expect(audio().volume).toBeCloseTo(0.64);
  });

  it("measures a pull from where the handle comes to rest", () => {
    // Snapped at 48, the handle rests at 174: the way there is not a pull.
    expect(pullFrom(48, 100, 174)).toBe(100);
    expect(pullFrom(48, 230, 174)).toBe(174);
    // Turning back counts at once.
    expect(pullFrom(100, 60, 174)).toBe(100);
    // A player that keeps its top edge in place measures from the snap.
    expect(pullFrom(0, 40, 0)).toBe(0);
    expect(pullFrom(-48, -90, -200)).toBe(-90);
  });

  it("follows the library's size setting", () => {
    const { rerender } = render(<MusicPlayer tracks={TRACKS} />);
    expect(button("Next track").className).toContain("size-11");
    expect(button("Shuffle").className).toContain("h-9");
    rerender(
      <SizeProvider size="compact">
        <MusicPlayer tracks={TRACKS} />
      </SizeProvider>
    );
    expect(button("Next track").className).toContain("size-9");
    expect(button("Shuffle").className).toContain("h-7");
  });

  it("shows the cover's color around it, under everything or not at all, in every size", () => {
    const tracks = TRACKS.map((t) => ({ ...t, cover: "/c.svg" }));
    for (const view of ["mini", "compact", "card"] as const) {
      for (const glow of ["off", "cover", "spread"] as const) {
        const { container, unmount } = render(
          <MusicPlayer tracks={tracks} defaultView={view} glow={glow} />
        );
        const light = container.querySelector("[data-music-player-glow]");
        expect(light?.getAttribute("data-music-player-glow") ?? "off").toBe(glow);
        unmount();
      }
    }
  });

  it("draws the card's waveform only from peaks, and a seek line without them", () => {
    const { container, unmount } = render(<MusicPlayer tracks={[{ ...TRACKS[0], peaks: undefined }]} />);
    const tall = (root: HTMLElement) => parseFloat(root.querySelector<HTMLElement>("[data-music-player-part='large'] [role=slider]")!.style.height);
    const line = tall(container);
    expect(screen.getByRole("slider", { name: "Seek in Alpha" })).toBeTruthy();
    unmount();
    const drawn = render(<MusicPlayer tracks={[{ ...TRACKS[0], peaks: [0.2, 1] }]} />);
    expect(tall(drawn.container)).toBeGreaterThan(line);
  });

  it("reports a like and a play once, in strict mode too", () => {
    const onLikedChange = vi.fn();
    const onPlayingChange = vi.fn();
    render(
      <StrictMode>
        <MusicPlayer tracks={TRACKS} onLikedChange={onLikedChange} onPlayingChange={onPlayingChange} />
      </StrictMode>
    );
    fireEvent.click(button("Like"));
    expect(onLikedChange.mock.calls).toEqual([[[TRACKS[0].id]]]);
    fireEvent.click(button("Play"));
    expect(onPlayingChange.mock.calls).toEqual([[true]]);
  });

  it("follows a new order of the tracks prop", () => {
    const { rerender } = render(<MusicPlayer tracks={TRACKS} />);
    rerender(<MusicPlayer tracks={[TRACKS[0], TRACKS[2], TRACKS[1]]} />);
    fireEvent.click(button("Next track"));
    expect(audio().getAttribute("src")).toBe(TRACKS[2].src);
  });

  it("gives the media keys to the player that started last", () => {
    const handlers = new Map<string, unknown>();
    const session = {
      metadata: null as unknown,
      setActionHandler: (action: string, handler: unknown) => handlers.set(action, handler),
    };
    Object.defineProperty(navigator, "mediaSession", { configurable: true, value: session });
    try {
      const { unmount } = render(
        <>
          <MusicPlayer aria-label="A" tracks={TRACKS} />
          <MusicPlayer aria-label="B" tracks={TRACKS} />
        </>
      );
      expect(handlers.size).toBe(0);
      const [a, b] = screen.getAllByRole("button", { name: "Play" });
      fireEvent.click(b);
      const fromB = handlers.get("pause");
      fireEvent.click(a);
      expect(handlers.get("pause")).not.toBe(fromB);
      expect(handlers.get("pause")).toBeTruthy();
      unmount();
      expect(handlers.get("pause")).toBeNull();
    } finally {
      delete (navigator as unknown as { mediaSession?: unknown }).mediaSession;
    }
  });

  it("shows the spinner only for a wait long enough to notice", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<MusicPlayer tracks={TRACKS} />);
      const audio = container.querySelector("audio")!;
      fireEvent.click(screen.getByRole("button", { name: "Play" }));
      const busy = () => screen.getByRole("button", { name: "Pause" }).getAttribute("aria-busy");
      fireEvent.playing(audio);
      fireEvent.waiting(audio);
      act(() => void vi.advanceTimersByTime(300));
      expect(busy()).toBeNull();
      fireEvent.playing(audio);
      act(() => void vi.advanceTimersByTime(1000));
      expect(busy()).toBeNull();
      fireEvent.waiting(audio);
      act(() => void vi.advanceTimersByTime(450));
      expect(busy()).toBe("true");
      fireEvent.playing(audio);
      expect(busy()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  describe("playing on a device", () => {
    const remote = Object.assign(new EventTarget(), {
      state: "disconnected",
      prompt: vi.fn(),
      watchAvailability: vi.fn(async () => 1),
      cancelWatchAvailability: vi.fn(async () => {}),
    });
    beforeEach(() => {
      Object.defineProperty(HTMLMediaElement.prototype, "remote", { configurable: true, get: () => remote });
    });
    afterEach(() => {
      cleanup();
      delete (HTMLMediaElement.prototype as unknown as { remote?: unknown }).remote;
      remote.state = "disconnected";
      remote.prompt.mockReset();
    });

    it("shows the button in the card only", () => {
      const button = () => screen.queryByRole("button", { name: "Connect to a device" });
      const { rerender } = render(<MusicPlayer tracks={TRACKS} view="card" />);
      expect(button()).not.toBeNull();
      rerender(<MusicPlayer tracks={TRACKS} view="compact" key="compact" />);
      expect(button()).toBeNull();
      rerender(<MusicPlayer tracks={TRACKS} view="mini" key="mini" />);
      expect(button()).toBeNull();
    });
    it("has no button when the browser cannot, or when it is off", () => {
      const { unmount } = render(<MusicPlayer tracks={TRACKS} remotePlayback={false} />);
      expect(screen.queryByRole("button", { name: "Connect to a device" })).toBeNull();
      unmount();
      delete (HTMLMediaElement.prototype as unknown as { remote?: unknown }).remote;
      render(<MusicPlayer tracks={TRACKS} />);
      expect(screen.queryByRole("button", { name: "Connect to a device" })).toBeNull();
    });

    it("sits on the second row in the card", () => {
      render(<MusicPlayer tracks={TRACKS} />);
      expect(button("Connect to a device").closest("[data-music-player-part=more]")).toBeTruthy();
    });

    it("follows the connection", () => {
      render(<MusicPlayer tracks={TRACKS} />);
      act(() => {
        remote.state = "connected";
        remote.dispatchEvent(new Event("connect"));
      });
      expect(button("Playing on a device")).toBeTruthy();
      act(() => {
        remote.state = "disconnected";
        remote.dispatchEvent(new Event("disconnect"));
      });
      expect(button("Connect to a device")).toBeTruthy();
    });

    it("says when there is no device, and nothing when the picker is closed", async () => {
      const { container } = render(<MusicPlayer tracks={TRACKS} />);
      const said = () => container.querySelector("[aria-live]")!.textContent;
      remote.prompt.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
      await act(async () => key("c"));
      expect(said()).toBe("");
      remote.prompt.mockRejectedValueOnce(new DOMException("", "NotFoundError"));
      await act(async () => key("c"));
      expect(said()).toBe("No device found");
    });
  });

  describe("picture in picture", () => {
    const api = window as unknown as { documentPictureInPicture?: unknown };
    let frame: HTMLIFrameElement;
    const requestWindow = vi.fn(async () => frame.contentWindow);
    beforeEach(() => {
      frame = document.body.appendChild(document.createElement("iframe"));
      requestWindow.mockClear();
      frame.contentWindow!.close = () => {
        frame.contentWindow!.dispatchEvent(new Event("pagehide"));
      };
      frame.contentWindow!.resizeTo = () => {};
      api.documentPictureInPicture = { requestWindow };
    });
    it("closes the window when the player is gone before it opens", async () => {
      const close = vi.fn();
      frame.contentWindow!.close = close;
      const { unmount } = render(<MusicPlayer tracks={TRACKS} />);
      fireEvent.click(button("Picture in picture"));
      unmount();
      await waitFor(() => expect(close).toHaveBeenCalled());
    });

    afterEach(() => {
      cleanup();
      document.body.className = "";
      delete api.documentPictureInPicture;
      frame.remove();
    });

    it("has no button where the browser has no such window, or when it is off", () => {
      const { unmount } = render(<MusicPlayer tracks={TRACKS} pictureInPicture={false} />);
      expect(screen.queryByRole("button", { name: "Picture in picture" })).toBeNull();
      unmount();
      delete api.documentPictureInPicture;
      render(<MusicPlayer tracks={TRACKS} />);
      expect(screen.queryByRole("button", { name: "Picture in picture" })).toBeNull();
    });

    it("moves the view and leaves the sound in the page, then comes back", async () => {
      document.body.className = "some-font";
      render(<MusicPlayer tracks={TRACKS} />);
      const sound = audio();
      fireEvent.click(button("Picture in picture"));
      await screen.findByText("Playing in its own window");
      expect(requestWindow).toHaveBeenCalledWith(
        expect.objectContaining({ width: 384, height: expect.any(Number) })
      );
      expect(frame.contentDocument!.querySelector("[data-slot=music-player]")).toBeTruthy();
      expect(document.querySelector("[data-slot=music-player]")).toBeNull();
      expect(audio()).toBe(sound);
      // The keys work there at once, and what <body> sets comes along.
      expect(frame.contentDocument!.activeElement?.getAttribute("data-slot")).toBe("music-player");
      expect(frame.contentDocument!.body.className).toBe("some-font");
      fireEvent.click(button("Bring back"));
      await waitFor(() => expect(player()).toBeTruthy());
      expect(frame.contentDocument!.querySelector("[data-slot=music-player]")).toBeNull();
      expect(audio()).toBe(sound);
    });

    it("gives the page its arrow keys back once the player has left it", async () => {
      render(<MusicPlayer tracks={TRACKS} defaultVolume={0.5} />);
      fireEvent.pointerEnter(player(), { pointerType: "mouse" });
      fireEvent.click(button("Picture in picture"));
      await screen.findByText("Playing in its own window");
      expect(fireEvent.keyDown(document.body, { key: "ArrowUp" })).toBe(true);
      expect(audio().volume).toBeCloseTo(0.25);
    });
  });

  it("keeps focus in the player when the card shrinks from under its second row", async () => {
    render(<MusicPlayer tracks={TRACKS.map((t) => ({ ...t, lyrics: [{ time: 0, text: "La" }] }))} />);
    const queue = button("Queue");
    expect(queue.closest("[data-music-player-part=more]")).toBeTruthy();
    queue.focus();
    fireEvent.keyDown(queue, { key: "Escape" });
    expect(player().getAttribute("data-view")).toBe("mini");
    expect(document.activeElement).toBe(button("Open player, Alpha by One"));
  });

  it("does not read the track out again when the volume note goes", () => {
    const { container } = render(<MusicPlayer tracks={TRACKS} />);
    fireEvent.click(button("Play"));
    const [notes, status] = container.querySelectorAll("[aria-live]");
    expect(status.textContent).toBe("Playing Alpha by One");
    key("ArrowDown");
    expect(notes.textContent).toBe("Volume 75%");
    expect(status.textContent).toBe("Playing Alpha by One");
  });

  it("shuffles and cycles repeat from the transport row", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    expect(button("Shuffle").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button("Shuffle"));
    expect(button("Shuffle").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Repeat: off"));
    fireEvent.click(button("Repeat: queue"));
    fireEvent.click(button("Repeat: this track"));
    expect(button("Repeat: off")).toBeTruthy();
  });

  it("bursts for a like given here, not for a track already liked", () => {
    const { container } = render(<MusicPlayer tracks={TRACKS} defaultLiked={["b"]} />);
    const burst = () => container.querySelector("[data-slot='like-burst']");
    fireEvent.click(button("Like"));
    expect(burst()).not.toBeNull();
    fireEvent.click(button("Like"));
    expect(burst()).toBeNull();
    fireEvent.click(button("Next track"));
    expect(button("Like").getAttribute("aria-pressed")).toBe("true");
    expect(burst()).toBeNull();
  });

  it("names the queue and the lyrics once, on the buttons that switch them", async () => {
    render(<MusicPlayer tracks={TRACKS.map((t) => ({ ...t, lyrics: [{ time: 0, text: "La" }] }))} />);
    fireEvent.click(button("Queue"));
    expect(screen.queryByRole("tab")).toBeNull();
    expect(button("Queue").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Lyrics"));
    expect(button("Lyrics").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("group", { name: "Lyrics" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("group", { name: "Queue" })).toBeNull());
  });

  it("puts the queue in place of the title and the waveform", () => {
    render(<MusicPlayer tracks={TRACKS} />);
    const wave = screen.getByRole("slider", { name: /^Seek/ });
    expect(wave.closest("[inert]")).toBeNull();
    fireEvent.click(button("Queue"));
    expect(wave.closest("[inert]")).not.toBeNull();
    fireEvent.click(button("Queue"));
    expect(wave.closest("[inert]")).toBeNull();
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

  it.each([
    ["star", "Favorite", 5],
    ["plus", "Save", 7],
  ] as const)("saves with a %s and its own burst", (saveIcon, name, pairs) => {
    const onLikedChange = vi.fn();
    const { container } = render(
      <MusicPlayer tracks={TRACKS} saveIcon={saveIcon} onLikedChange={onLikedChange} />
    );
    fireEvent.click(button(name));
    expect(onLikedChange).toHaveBeenLastCalledWith(["a"]);
    expect(button(name).getAttribute("aria-pressed")).toBe("true");
    // The ring, then 2 dots a pair.
    expect(container.querySelectorAll("[data-slot='like-burst'] circle")).toHaveLength(1 + pairs * 2);
    fireEvent.click(button(name));
    expect(container.querySelector("[data-slot='like-burst']")).toBeNull();
  });

  it("changes the volume with its slider closed, from the seek bar or under the pointer", () => {
    render(<MusicPlayer tracks={TRACKS} defaultVolume={0.5} />);
    const seek = screen.getAllByRole("slider").find((s) => /Seek/.test(s.getAttribute("aria-label")!))!;
    fireEvent.keyDown(seek, { key: "ArrowUp" });
    expect(audio().volume).toBeCloseTo(0.55 * 0.55);
    // Not hovered, not focused: the page keeps its keys.
    fireEvent.keyDown(document.body, { key: "ArrowUp" });
    expect(audio().volume).toBeCloseTo(0.55 * 0.55);
    fireEvent.pointerEnter(screen.getByRole("region"), { pointerType: "mouse" });
    fireEvent.keyDown(document.body, { key: "ArrowUp" });
    expect(audio().volume).toBeCloseTo(0.6 * 0.6);
  });

  it("has no save button when saveIcon is false", () => {
    render(<MusicPlayer tracks={TRACKS} saveIcon={false} />);
    expect(screen.queryByRole("button", { name: "Like" })).toBeNull();
  });

  it("changes view from its buttons and keys, and reports it", () => {
    const onViewChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} onViewChange={onViewChange} />);
    key("q");
    expect(player().getAttribute("data-view")).toBe("card");
    expect(screen.getByRole("list", { name: "Queue" })).toBeTruthy();
    key("Escape");
    expect(screen.queryByRole("button", { name: "Queue" })?.getAttribute("aria-pressed")).not.toBe("true");
    expect(player().getAttribute("data-view")).toBe("card");
    key("Escape");
    expect(player().getAttribute("data-view")).toBe("mini");
    expect(onViewChange).toHaveBeenLastCalledWith("mini");
    fireEvent.click(button("Open player, Alpha by One"));
    expect(player().getAttribute("data-view")).toBe("card");
  });

  it("stays in the view a controlled prop holds", () => {
    function Host() {
      const [view, setView] = useState<MusicPlayerView>("mini");
      return (
        <>
          <button onClick={() => setView("card")}>open</button>
          <MusicPlayer tracks={TRACKS} view={view} onViewChange={() => {}} />
        </>
      );
    }
    render(<Host />);
    fireEvent.click(button("Open player, Alpha by One"));
    expect(player().getAttribute("data-view")).toBe("mini");
    fireEvent.click(screen.getByText("open"));
    expect(player().getAttribute("data-view")).toBe("card");
  });

  it("plays the row picked from the queue", () => {
    render(<MusicPlayer tracks={TRACKS} defaultPanel="queue" />);
    const rows = screen.getByRole("list", { name: "Queue" }).querySelectorAll("li");
    expect(rows).toHaveLength(3);
    fireEvent.click(rows[2].querySelector("button")!);
    expect(audio().getAttribute("src")).toBe("/c.mp3");
    expect(rows[2].getAttribute("aria-current")).toBe("true");
    expect(playSpy).toHaveBeenCalled();
  });

  it("reorders the queue from a grip's arrow keys", () => {
    const onTracksChange = vi.fn();
    render(<MusicPlayer tracks={TRACKS} defaultPanel="queue" onTracksChange={onTracksChange} />);
    fireEvent.keyDown(button("Reorder Alpha"), { key: "ArrowDown" });
    expect(onTracksChange).toHaveBeenLastCalledWith([TRACKS[1], TRACKS[0], TRACKS[2]]);
    // Next now follows the new order.
    fireEvent.click(button("Next track"));
    expect(audio().getAttribute("src")).toBe("/c.mp3");
  });

  it("has no grips when reorderable is off", () => {
    render(<MusicPlayer tracks={TRACKS} defaultPanel="queue" reorderable={false} />);
    expect(screen.queryByRole("button", { name: "Reorder Alpha" })).toBeNull();
  });

  it("drops the queue controls for 1 track and the lyrics for none", () => {
    render(<MusicPlayer tracks={[TRACKS[1]]} defaultPanel="queue" />);
    // Nothing for the panel to show, so the details stay.
    expect(player().getAttribute("data-view")).toBe("card");
    expect(screen.queryByRole("button", { name: "Next track" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Queue" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Lyrics" })).toBeNull();
  });

  it("seeks to a clicked lyric and starts playing", () => {
    render(<MusicPlayer tracks={TRACKS} defaultPanel="lyrics" />);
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
