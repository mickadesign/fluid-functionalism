"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMotionValue, type MotionValue } from "motion/react";
import { Engine } from "./engine";
import {
  RESTART_AFTER,
  clamp,
  moveItem,
  pickNext,
  pickPrevious,
  type RepeatMode,
} from "./logic";
import { TRACKS, trackCover, trackDuration, type Track } from "./tracks";

// ---------------------------------------------------------------------------
// The player's state. Everything that changes a few times a minute is React
// state (the track, the queue, play or pause). The playback position changes
// 60 times a second, so it lives in a motion value: the scrubber, the clock
// and the lyrics read it without the player re-rendering on every frame.
// ---------------------------------------------------------------------------

export interface Player {
  track: Track;
  queue: readonly Track[];
  playing: boolean;
  /** +1 when the last change went forward in the queue, -1 when back. */
  direction: 1 | -1;
  duration: number;
  /** Seconds into the track, live. */
  time: MotionValue<number>;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  liked: ReadonlySet<string>;
  toggle: () => void;
  play: (id?: string) => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  seek: (time: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleLike: (id?: string) => void;
  reorder: (ids: readonly string[]) => void;
  move: (id: string, delta: number) => void;
  /** Low, mid and high energy of what is sounding, or null when silent. */
  getLevels: () => [number, number, number] | null;
}

const byId = new Map(TRACKS.map((t) => [t.id, t]));

export function usePlayer(): Player {
  const [order, setOrder] = useState<readonly string[]>(() => TRACKS.map((t) => t.id));
  const [currentId, setCurrentId] = useState(TRACKS[0].id);
  const [playing, setPlaying] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [volume, setVolumeState] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [liked, setLiked] = useState<ReadonlySet<string>>(() => new Set(["northbound"]));
  const time = useMotionValue(0);

  const engineRef = useRef<Engine | null>(null);
  const history = useRef<string[]>([]);
  const played = useRef<Set<string>>(new Set());
  // The latest state, for the engine's callbacks and the media keys, which
  // outlive the render that set them up.
  const state = useRef({ order, currentId, shuffle, repeat, volume, muted });
  state.current = { order, currentId, shuffle, repeat, volume, muted };

  const engine = useCallback(() => {
    if (!engineRef.current) {
      const created = new Engine();
      created.load(byId.get(state.current.currentId) ?? TRACKS[0]);
      created.setVolume(state.current.muted ? 0 : state.current.volume);
      engineRef.current = created;
    }
    return engineRef.current;
  }, []);

  /** Switches track. `keepPlaying` starts it; otherwise it waits at 0:00. */
  const load = useCallback(
    (id: string, keepPlaying: boolean, dir: 1 | -1) => {
      const next = byId.get(id);
      if (!next) return;
      const e = engine();
      e.pause();
      e.load(next);
      time.set(0);
      setDirection(dir);
      setCurrentId(id);
      if (keepPlaying) e.play();
      setPlaying(keepPlaying);
    },
    [engine, time]
  );

  const advance = useCallback(
    (auto: boolean) => {
      const s = state.current;
      played.current.add(s.currentId);
      const nextId = pickNext({
        order: s.order,
        currentId: s.currentId,
        shuffle: s.shuffle,
        repeat: s.repeat,
        played: played.current,
        auto,
      });
      if (nextId === null) {
        // The queue played out: rest on the first track, ready to start over.
        played.current.clear();
        history.current = [];
        load(s.order[0], false, 1);
        return;
      }
      if (played.current.size >= s.order.length) played.current.clear();
      if (nextId !== s.currentId) history.current.push(s.currentId);
      load(nextId, auto ? true : engine().isPlaying, 1);
    },
    [engine, load]
  );

  useEffect(() => {
    const e = engine();
    e.onEnded = () => advance(true);
    return () => {
      e.dispose();
      engineRef.current = null;
    };
  }, [engine, advance]);

  // While it plays, the position follows the engine's clock once a frame.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const loop = () => {
      time.set(engine().getTime());
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, engine, time]);

  const play = useCallback(
    (id?: string) => {
      const s = state.current;
      if (id && id !== s.currentId) {
        const from = s.order.indexOf(s.currentId);
        const to = s.order.indexOf(id);
        history.current.push(s.currentId);
        played.current.add(s.currentId);
        load(id, true, to >= from ? 1 : -1);
        return;
      }
      engine().play();
      setPlaying(true);
    },
    [engine, load]
  );

  const pause = useCallback(() => {
    const e = engine();
    e.pause();
    time.set(e.getTime());
    setPlaying(false);
  }, [engine, time]);

  const toggle = useCallback(() => {
    if (engine().isPlaying) pause();
    else play();
  }, [engine, pause, play]);

  const seek = useCallback(
    (to: number) => {
      const e = engine();
      e.seek(to);
      time.set(e.getTime());
    },
    [engine, time]
  );

  const seekBy = useCallback(
    (delta: number) => {
      const e = engine();
      seek(clamp(e.getTime() + delta, 0, e.duration));
    },
    [engine, seek]
  );

  const next = useCallback(() => advance(false), [advance]);

  const previous = useCallback(() => {
    const s = state.current;
    const e = engine();
    if (e.getTime() > RESTART_AFTER) {
      seek(0);
      return;
    }
    const id = pickPrevious(s.order, s.currentId, history.current);
    if (history.current[history.current.length - 1] === id) history.current.pop();
    load(id, e.isPlaying, -1);
  }, [engine, load, seek]);

  const setVolume = useCallback(
    (value: number) => {
      const v = clamp(value, 0, 1);
      setVolumeState(v);
      setMuted(false);
      engine().setVolume(v);
    },
    [engine]
  );

  const toggleMute = useCallback(() => {
    const s = state.current;
    // Unmuting a volume of 0 would stay silent: it comes back at half.
    if (!s.muted && s.volume === 0) {
      setVolumeState(0.5);
      engine().setVolume(0.5);
      return;
    }
    setMuted(!s.muted);
    engine().setVolume(s.muted ? s.volume : 0);
  }, [engine]);

  const toggleShuffle = useCallback(() => {
    played.current.clear();
    setShuffle((v) => !v);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"));
  }, []);

  const toggleLike = useCallback((id?: string) => {
    const target = id ?? state.current.currentId;
    setLiked((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(target)) nextSet.delete(target);
      else nextSet.add(target);
      return nextSet;
    });
  }, []);

  const reorder = useCallback((ids: readonly string[]) => setOrder(ids), []);

  const move = useCallback((id: string, delta: number) => {
    setOrder((prev) => moveItem(prev, prev.indexOf(id), delta));
  }, []);

  const getLevels = useCallback(() => engineRef.current?.getLevels() ?? null, []);

  const track = byId.get(currentId) ?? TRACKS[0];
  const duration = trackDuration(track);
  const queue = useMemo(() => order.map((id) => byId.get(id)!).filter(Boolean), [order]);

  // The system's media controls: the keyboard's play and skip keys, a
  // headset's buttons, the lock screen.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    if (typeof MediaMetadata !== "undefined") {
      session.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: "Cadence",
        artwork: [{ src: trackCover(track), sizes: "400x400", type: "image/svg+xml" }],
      });
    }
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => play()],
      ["pause", () => pause()],
      ["nexttrack", () => next()],
      ["previoustrack", () => previous()],
      ["seekto", (d) => d.seekTime != null && seek(d.seekTime)],
      ["seekbackward", (d) => seekBy(-(d.seekOffset ?? 10))],
      ["seekforward", (d) => seekBy(d.seekOffset ?? 10)],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // This browser does not know the action.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // Same.
        }
      }
    };
  }, [track, play, pause, next, previous, seek, seekBy]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing]);

  return {
    track,
    queue,
    playing,
    direction,
    duration,
    time,
    volume,
    muted,
    shuffle,
    repeat,
    liked,
    toggle,
    play,
    pause,
    next,
    previous,
    seek,
    seekBy,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleLike,
    reorder,
    move,
    getLevels,
  };
}
