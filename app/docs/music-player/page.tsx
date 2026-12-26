"use client";

import { useState } from "react";
import { MusicPlayer, type MusicPlayerTrack } from "@/components/ui/music-player";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/registry/default/kbd";
import { ComponentPreview } from "@/lib/docs/ComponentPreview";
import { PropsTable } from "@/lib/docs/PropsTable";
import { DocPage, DocSection } from "@/lib/docs/DocPage";
import { PlaygroundLayout } from "@/lib/docs/playground";
import { MusicPlayerPlayground } from "@/lib/docs/playgrounds/music-player";
import { DEMO_TRACKS } from "@/lib/docs/music-player-tracks";
import { apiReference } from "@/lib/docs/api/music-player";

const basicCode = `import { MusicPlayer } from "./components";

<MusicPlayer
  tracks={[
    {
      id: "low-tide",
      title: "Low Tide",
      artist: "Marée",
      src: "/music/low-tide.mp3",
      cover: "/music/low-tide.jpg",
    },
  ]}
/>`;

const queueCode = `import { MusicPlayer, type MusicPlayerTrack } from "./components";

const tracks: MusicPlayerTrack[] = [
  {
    id: "low-tide",
    title: "Low Tide",
    artist: "Marée",
    src: "/music/low-tide.mp3",
    cover: "/music/low-tide.jpg",
    duration: 94,
    // Loudness over time, 0 to 1. Any number of samples.
    peaks: [0.09, 0.26, 0.24, 0.15 /* … */],
    // Lines in time order, time in seconds.
    lyrics: [
      { time: 14.3, text: "The harbor empties out by six" },
      { time: 17.1, text: "The boats lean over in the sand" },
    ],
  },
  // …
];

<MusicPlayer tracks={tracks} defaultView="full" />`;

const miniCode = `<MusicPlayer tracks={tracks} defaultView="mini" />`;

const controlledCode = `"use client";

import { useState } from "react";
import { Button, MusicPlayer } from "./components";

export default function Album() {
  const [trackId, setTrackId] = useState(tracks[0].id);
  return (
    <>
      {tracks.slice(0, 3).map((track) => (
        <Button
          key={track.id}
          variant="secondary"
          size="compact"
          active={track.id === trackId}
          onClick={() => setTrackId(track.id)}
        >
          {track.title}
        </Button>
      ))}
      <MusicPlayer
        tracks={tracks}
        trackId={trackId}
        onTrackChange={(track) => setTrackId(track.id)}
        defaultView="mini"
      />
    </>
  );
}`;

const peaksCode = `// Run once per file, at build time or on upload, and store the result.
async function readPeaks(url: string, count = 160): Promise<number[]> {
  const data = await (await fetch(url)).arrayBuffer();
  const audio = await new AudioContext().decodeAudioData(data);
  const samples = audio.getChannelData(0);
  const size = Math.floor(samples.length / count);
  const peaks = Array.from({ length: count }, (_, i) => {
    let sum = 0;
    for (let j = i * size; j < (i + 1) * size; j++) sum += samples[j] ** 2;
    return Math.sqrt(sum / size);
  });
  const max = Math.max(...peaks) || 1;
  return peaks.map((peak) => +(peak / max).toFixed(2));
}`;

// A track with nothing but a file: no cover, no waveform data, no lyrics.
const BARE: MusicPlayerTrack[] = [
  { id: "low-tide", title: "Low Tide", artist: "Marée", src: DEMO_TRACKS[0].src, cover: DEMO_TRACKS[0].cover },
];

const KEYS: [keys: string[], action: string][] = [
  [["Space"], "Play or pause. K does the same from anywhere in the player."],
  [["←", "→"], "Seek 5 seconds."],
  [["⇧", "←"], "Previous track. ⇧ → for the next."],
  [["↑", "↓"], "Volume."],
  [["M"], "Mute."],
  [["H"], "Like."],
  [["S"], "Shuffle."],
  [["R"], "Repeat: off, all, 1."],
  [["Q"], "Open or close the queue."],
  [["L"], "Open or close the lyrics."],
  [["Esc"], "Step the view down: full to card, card to mini."],
];

function ControlledDemo() {
  const [trackId, setTrackId] = useState(DEMO_TRACKS[0].id);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">
        {DEMO_TRACKS.slice(0, 3).map((track) => (
          <Button
            key={track.id}
            variant="secondary"
            size="compact"
            active={track.id === trackId}
            onClick={() => setTrackId(track.id)}
          >
            {track.title}
          </Button>
        ))}
      </div>
      <MusicPlayer
        tracks={DEMO_TRACKS}
        trackId={trackId}
        onTrackChange={(track) => setTrackId(track.id)}
        defaultView="mini"
      />
    </div>
  );
}

// The state + controls live in the shared module (lib/docs/playgrounds) so
// the /demo slide can drive the same sandbox from its pen menu.
function MusicPlayerPlaygroundSection() {
  return (
    <MusicPlayerPlayground>
      {({ preview, controls, code }) => (
        <PlaygroundLayout
          expandable
          label="Music player controls"
          controls={controls}
          preview={
            <ComponentPreview code={code} padding="responsive" minHeightClass="min-h-[600px]">
              {preview}
            </ComponentPreview>
          }
        />
      )}
    </MusicPlayerPlayground>
  );
}

export default function MusicPlayerDoc() {
  return (
    <DocPage
      title="Music Player"
      slug="music-player"
      description="A player in 3 views that morph into each other: a bar, a card with a waveform, and a queue with lyrics."
    >
      <DocSection title="Playground">
        <MusicPlayerPlaygroundSection />
      </DocSection>

      <DocSection title="Basic">
        <p className="text-site-body text-muted-foreground">
          A track needs an id, a title and a file. With 1 track the player drops Next, Previous and the queue, and
          without <code>peaks</code> the scrubber draws bars of 1 height.
        </p>
        <ComponentPreview code={basicCode} padding="responsive">
          <MusicPlayer tracks={BARE} />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Queue and lyrics">
        <p className="text-site-body text-muted-foreground">
          Give it several tracks and the full view lists them: click a row to play it, drag its grip to reorder.
          Tracks with <code>lyrics</code> add a tab where the line being sung stays in the middle, and a click on a
          line jumps to it.
        </p>
        <ComponentPreview code={queueCode} padding="responsive" minHeightClass="min-h-[600px]">
          <MusicPlayer tracks={DEMO_TRACKS} defaultView="full" defaultPanel="lyrics" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Mini">
        <p className="text-site-body text-muted-foreground">
          The bar for the corner of an app. A hairline along its bottom edge keeps the position in view, and a click
          on the cover or the title opens the card.
        </p>
        <ComponentPreview code={miniCode} padding="responsive" minHeightClass="min-h-[200px]">
          <MusicPlayer tracks={DEMO_TRACKS} defaultView="mini" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Controlled track">
        <p className="text-site-body text-muted-foreground">
          Set <code>trackId</code> to pick the track from your own page, such as an album&rsquo;s track list.
          <code> onTrackChange</code> tells you when the player moves on by itself.
        </p>
        <ComponentPreview code={controlledCode} padding="responsive" minHeightClass="min-h-[200px]">
          <ControlledDemo />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Waveform data">
        <p className="text-site-body text-muted-foreground">
          The player never downloads a file to draw it: a waveform is data you pass in, so a queue of 100 tracks costs
          nothing until one plays. Measure each file once and store the numbers with the track.
        </p>
        <ComponentPreview code={peaksCode} padding="responsive">
          <MusicPlayer tracks={DEMO_TRACKS.slice(2, 3)} likeable={false} />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Keyboard">
        <p className="text-site-body text-muted-foreground">
          The keys work while focus is anywhere in the player, and a focused control keeps its own: arrows on the
          volume move the volume. The system&rsquo;s media keys and the lock screen control it too.
        </p>
        <ul className="flex flex-col">
          {KEYS.map(([keys, action]) => (
            <li
              key={action}
              className="flex items-center gap-4 border-b border-border py-2 text-site-body text-foreground last:border-b-0"
            >
              <span className="flex w-20 shrink-0 gap-1">
                {keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
              <span className="text-muted-foreground">{action}</span>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection title="API Reference">
        <PropsTable groups={apiReference} />
      </DocSection>
    </DocPage>
  );
}
