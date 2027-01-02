"use client";

import { useMemo, useState } from "react";
import { MusicPlayer, type MusicPlayerSaveIcon, type MusicPlayerView } from "@/components/ui/music-player";
import { Switch } from "@/registry/radix/switch";
import { PLAY_SWITCH, PlayDivider, PlayField, PlaySelect, PlaygroundPanel } from "@/lib/docs/playground";
import { DEMO_TRACKS } from "@/lib/docs/music-player-tracks";
import type { PlaygroundProps } from "./types";

// ── MusicPlayer playground ───────────────────────────────
// The 12 demo tracks in one player. The View control and the player's own
// buttons drive the same state, so shrinking the card by its handle moves the select
// too: the playground is the controlled `view` prop in use.

interface PlayState {
  view: MusicPlayerView;
  /** 1 track has no queue, no Next and no Previous. */
  queue: boolean;
  lyrics: boolean;
  waveform: boolean;
  /** The cover's color: none, around the cover, or under the whole player. */
  glow: "off" | "cover" | "spread";
  /** The AirPlay or Cast button. */
  device: boolean;
  volume: boolean;
  save: "off" | MusicPlayerSaveIcon;
  reorderable: boolean;
}

const DEFAULT_STATE: PlayState = {
  view: "card",
  queue: true,
  lyrics: true,
  waveform: true,
  glow: "cover",
  device: true,
  volume: true,
  save: "heart",
  reorderable: true,
};

function pick<T>(options: readonly T[]): T {
  return options[Math.floor(Math.random() * options.length)];
}

export function buildMusicPlayerPlaygroundCode(o: PlayState): string {
  const track = [
    `    id: "low-tide",`,
    `    title: "Low Tide",`,
    `    artist: "Marée",`,
    `    src: "/music/low-tide.mp3",`,
    `    cover: "/music/low-tide.jpg",`,
    ...(o.waveform ? [`    peaks: [0.09, 0.26, 0.24, 0.15 /* … */],`] : []),
    ...(o.lyrics ? [`    lyrics: [{ time: 14.3, text: "The harbor empties out by six" } /* … */],`] : []),
  ];
  const props = [
    `      tracks={tracks}`,
    `      view={view}`,
    `      onViewChange={setView}`,
    ...(o.glow === "cover" ? [] : [`      glow="${o.glow}"`]),
    ...(o.device ? [] : [`      remotePlayback={false}`]),
    ...(o.volume ? [] : [`      volumeControl={false}`]),
    ...(o.save === "off" ? [`      saveIcon={false}`] : o.save === "heart" ? [] : [`      saveIcon="${o.save}"`]),
    ...(o.reorderable || !o.queue ? [] : [`      reorderable={false}`]),
  ];
  return [
    `"use client";`,
    ``,
    `import { useState } from "react";`,
    `import { MusicPlayer, type MusicPlayerTrack, type MusicPlayerView } from "./components";`,
    ``,
    `const tracks: MusicPlayerTrack[] = [`,
    `  {`,
    ...track,
    `  },`,
    ...(o.queue ? [`  // … 11 more`] : []),
    `];`,
    ``,
    `export default function Player() {`,
    `  const [view, setView] = useState<MusicPlayerView>("${o.view}");`,
    `  return (`,
    `    <MusicPlayer`,
    ...props,
    `    />`,
    `  );`,
    `}`,
  ].join("\n");
}

export function MusicPlayerPlayground({ children }: PlaygroundProps) {
  const [state, setState] = useState<PlayState>(DEFAULT_STATE);
  const set = <K extends keyof PlayState>(key: K, value: PlayState[K]) =>
    setState((prev) => ({ ...prev, [key]: value }));

  const tracks = useMemo(
    () =>
      (state.queue ? DEMO_TRACKS : DEMO_TRACKS.slice(0, 1)).map((track) => ({
        ...track,
        peaks: state.waveform ? track.peaks : undefined,
        lyrics: state.lyrics ? track.lyrics : undefined,
      })),
    [state.queue, state.waveform, state.lyrics]
  );

  const randomize = () =>
    setState({
      view: pick(["mini", "compact", "card"] as const),
      queue: pick([true, true, false]),
      lyrics: pick([true, true, false]),
      waveform: pick([true, true, false]),
      glow: pick(["off", "cover", "spread"] as const),
      device: pick([true, true, false]),
      volume: pick([true, true, false]),
      save: pick(["off", "heart", "star", "plus"] as const),
      reorderable: pick([true, false]),
    });

  const controls = (
    <PlaygroundPanel onShuffle={randomize}>
      <PlayField label="View">
        <PlaySelect
          value={state.view}
          onChange={(v) => set("view", v as MusicPlayerView)}
          options={[
            { value: "mini", label: "Mini" },
            { value: "compact", label: "Compact" },
            { value: "card", label: "Card" },
          ]}
        />
      </PlayField>
      <PlayField label="Color">
        <PlaySelect
          value={state.glow}
          onChange={(v) => set("glow", v as PlayState["glow"])}
          options={[
            { value: "off", label: "Off" },
            { value: "cover", label: "Around the cover" },
            { value: "spread", label: "Under everything" },
          ]}
        />
      </PlayField>
      <PlayField label="Save">
        <PlaySelect
          value={state.save}
          onChange={(v) => set("save", v as PlayState["save"])}
          options={[
            { value: "off", label: "Off" },
            { value: "heart", label: "Heart" },
            { value: "star", label: "Star" },
            { value: "plus", label: "Plus" },
          ]}
        />
      </PlayField>
      <PlayDivider />
      <Switch label="Queue" checked={state.queue} onToggle={() => set("queue", !state.queue)} className={PLAY_SWITCH} />
      <Switch label="Lyrics" checked={state.lyrics} onToggle={() => set("lyrics", !state.lyrics)} className={PLAY_SWITCH} />
      <Switch label="Waveform" checked={state.waveform} onToggle={() => set("waveform", !state.waveform)} className={PLAY_SWITCH} />
      <Switch label="Volume" checked={state.volume} onToggle={() => set("volume", !state.volume)} className={PLAY_SWITCH} />
      <Switch label="AirPlay and Cast" checked={state.device} onToggle={() => set("device", !state.device)} className={PLAY_SWITCH} />
      <Switch
        label="Reorder"
        checked={state.reorderable}
        onToggle={() => set("reorderable", !state.reorderable)}
        disabled={!state.queue}
        className={PLAY_SWITCH}
      />
    </PlaygroundPanel>
  );

  const player = (
    <MusicPlayer
      glow={state.glow}
      tracks={tracks}
      view={state.view}
      onViewChange={(view) => set("view", view)}
      remotePlayback={state.device}
      volumeControl={state.volume}
      saveIcon={state.save === "off" ? false : state.save}
      reorderable={state.reorderable}
    />
  );

  return children({
    preview: player,
    demoPreview: player,
    demoMaxWidth: 720,
    controls,
    code: buildMusicPlayerPlaygroundCode(state),
  });
}
