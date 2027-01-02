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

<MusicPlayer tracks={tracks} defaultPanel="queue" />`;

const miniCode = `<MusicPlayer tracks={tracks} defaultView="mini" />`;

const compactCode = `<MusicPlayer tracks={tracks} defaultView="compact" />`;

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
  [["↑", "↓"], "Volume, also with the pointer over the player. On the handle, the player's size."],
  [["M"], "Mute."],
  [["H"], "Save: like, favorite or add."],
  [["S"], "Shuffle."],
  [["R"], "Repeat: off, all, 1."],
  [["Q"], "Open or close the queue."],
  [["L"], "Open or close the lyrics."],
  [["C"], "Pick a speaker or a TV to play on. Where the browser can."],
  [["P"], "Pop out into a floating window, or come back. Where the browser has one."],
  [["Esc"], "Close the queue or the lyrics, then shrink to mini."],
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
            <ComponentPreview code={code} align="bottom" padding="responsive" minHeightClass="min-h-[680px]">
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
      description="A player in 3 sizes you drag between: a bar, a compact player, and a card with a waveform, a queue and lyrics."
    >
      <DocSection title="Playground">
        <MusicPlayerPlaygroundSection />
      </DocSection>

      <DocSection title="Basic">
        <p className="text-site-body text-muted-foreground">
          A track needs an id, a title and a file. With 1 track the player drops Next, Previous and the queue, and
          without <code>peaks</code> the waveform is a plain seek line.
        </p>
        <ComponentPreview code={basicCode} align="bottom" padding="responsive">
          <MusicPlayer tracks={BARE} />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Queue and lyrics">
        <p className="text-site-body text-muted-foreground">
          Give it several tracks and the Queue button lists them inside the card: click a row to play it, drag its grip to reorder.
          Tracks with <code>lyrics</code> add a Lyrics button, and a panel where the line being sung stays in the middle, and a click on a
          line jumps to it.
        </p>
        <ComponentPreview code={queueCode} align="bottom" padding="responsive" minHeightClass="min-h-[680px]">
          <MusicPlayer tracks={DEMO_TRACKS} defaultPanel="lyrics" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Mini">
        <p className="text-site-body text-muted-foreground">
          The bar for the corner of an app. A hairline along its bottom edge keeps the position in view, and a click
          on the cover or the title opens the card.
        </p>
        <ComponentPreview code={miniCode} align="bottom" padding="responsive" minHeightClass="min-h-[200px]">
          <MusicPlayer tracks={DEMO_TRACKS} defaultView="mini" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Compact">
        <p className="text-site-body text-muted-foreground">
          The size between the bar and the card: every playback control, and a line to seek on in place of the
          waveform. Drag the handle on the top edge and the player snaps from one size to the next, or press it to go 1 size up.
        </p>
        <ComponentPreview code={compactCode} align="bottom" padding="responsive" minHeightClass="min-h-[320px]">
          <MusicPlayer tracks={DEMO_TRACKS} defaultView="compact" />
        </ComponentPreview>
      </DocSection>

      <DocSection title="Picture in picture">
        <p className="text-site-body text-muted-foreground">
          The button next to the heart pops the player out into a small window that stays above every other app, and the
          song plays on through the move. All 3 sizes work there: pick one from the handle, or resize the window and the
          player takes the largest that fits and fills the window, the cover growing or shrinking with it. Close the window and it is back in the page. It needs a browser with{" "}
          <code>documentPictureInPicture</code>, such as Chrome or Edge, and the button is hidden in the others. Turn it
          off with <code>pictureInPicture={"{false}"}</code>.
        </p>
      </DocSection>

      <DocSection title="Playing on a device">
        <p className="text-site-body text-muted-foreground">
          The card&rsquo;s cast button opens the browser&rsquo;s own device picker: AirPlay in Safari, Cast in Chrome. The player
          keeps its controls while the sound comes out of the speaker or the TV. The device fetches the file itself, so{" "}
          <code>src</code> has to be an address it can reach, not localhost. Browsers without the Remote Playback API
          don&rsquo;t show the button, and <code>remotePlayback={"{false}"}</code> removes it everywhere.
        </p>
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
          <MusicPlayer tracks={DEMO_TRACKS.slice(2, 3)} saveIcon={false} />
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
