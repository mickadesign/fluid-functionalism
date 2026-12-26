"use client";

import { fontWeights } from "@/registry/default/lib/font-weight";
import { ConceptFrame } from "@/app/concepts/_components/concept-frame";
import { Kbd } from "@/registry/default/kbd";
import { MusicPlayer } from "./player";
import { usePlayer } from "./use-player";

// Cadence: a music player. 6 tracks, each played live from a short score, so
// the page loads no audio and a seek never waits.

const KEYS: { keys: string[]; label: string }[] = [
  { keys: ["Space"], label: "Play" },
  { keys: ["←", "→"], label: "Seek" },
  { keys: ["⇧", "→"], label: "Next" },
  { keys: ["↑", "↓"], label: "Volume" },
  { keys: ["Q"], label: "Queue" },
  { keys: ["L"], label: "Lyrics" },
  { keys: ["Esc"], label: "Smaller" },
];

export default function CadencePage() {
  const player = usePlayer();

  return (
    <ConceptFrame>
      <div className="flex min-h-screen w-full flex-col items-center px-4 py-12">
        <div className="max-w-[440px] text-center">
          <h1
            className="text-site-display text-foreground"
            style={{ fontVariationSettings: fontWeights.bold }}
          >
            Cadence
          </h1>
          <p className="mt-2 text-site-subtitle text-muted-foreground">
            1 player, 3 sizes. Press Play, drag the waveform, then pull the pointer away from it to
            scrub slower.
          </p>
        </div>

        <div className="flex w-full flex-1 items-center justify-center py-10">
          <MusicPlayer player={player} />
        </div>

        {/* Keys mean nothing on a touch screen. */}
        <ul className="flex max-w-[640px] flex-wrap pointer-coarse:hidden items-center justify-center gap-x-5 gap-y-2 text-site-caption text-muted-foreground">
          {KEYS.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span className="flex items-center gap-0.5">
                {item.keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
              {item.label}
            </li>
          ))}
        </ul>
      </div>
    </ConceptFrame>
  );
}
