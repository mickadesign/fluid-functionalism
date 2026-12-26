// The API reference of /docs/music-player: its PropsTable and the API section
// of /docs/music-player.md both read these, so the two cannot drift.
import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const musicPlayerProps: PropDef[] = [
  { name: "tracks", type: "MusicPlayerTrack[]", description: "The queue, in play order. With 1 track the player has no Next, Previous or queue." },
  { name: "trackId", type: "string", description: "The current track, controlled. Pair it with onTrackChange." },
  { name: "defaultTrackId", type: "string", default: "the first track", description: "The track to start on." },
  { name: "onTrackChange", type: "(track: MusicPlayerTrack) => void", description: "Called when the track changes: Next, Previous, a pick from the queue, or the track before it ending." },
  { name: "view", type: '"mini" | "card" | "full"', description: "Controlled view. mini is a bar, card adds the waveform and the volume, full opens the queue and lyrics panel." },
  { name: "defaultView", type: '"mini" | "card" | "full"', default: '"card"', description: "The view to start in." },
  { name: "onViewChange", type: "(view) => void", description: "Called when a button or a key changes the view." },
  { name: "panel", type: '"queue" | "lyrics"', description: "Which tab the panel shows, controlled." },
  { name: "defaultPanel", type: '"queue" | "lyrics"', default: '"queue"', description: "The tab the panel opens on." },
  { name: "onPanelChange", type: "(panel) => void", description: "Called when the tab changes." },
  { name: "defaultVolume", type: "number", default: "0.8", description: "From 0 to 1." },
  { name: "defaultShuffle", type: "boolean", default: "false", description: "Starts with shuffle on. Shuffle plays every track once before any comes up again." },
  { name: "defaultRepeat", type: '"off" | "all" | "one"', default: '"off"', description: "off stops after the last track, all starts the queue over, one replays the track when it ends." },
  { name: "likeable", type: "boolean", default: "true", description: "Shows the heart beside the title." },
  { name: "defaultLiked", type: "string[]", description: "Ids of the tracks liked at the start." },
  { name: "onLikedChange", type: "(ids: string[]) => void", description: "Called with every liked id after a like or an unlike." },
  { name: "reorderable", type: "boolean", default: "true", description: "Lets the queue be reordered, by dragging a row\u2019s grip or with the up and down arrows on it." },
  { name: "onTracksChange", type: "(tracks: MusicPlayerTrack[]) => void", description: "Called with the tracks in their new order after a reorder." },
  { name: "onPlayingChange", type: "(playing: boolean) => void", description: "Called when playback starts or stops, from the player or from the system\u2019s media keys." },
  { name: "aria-label", type: "string", default: '"Music player"', description: "Names the player\u2019s region for assistive tech." },
  { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the player\u2019s root, which is also the scope of its keyboard shortcuts." },
];

export const musicPlayerTrackProps: PropDef[] = [
  { name: "id", type: "string", description: "Unique in the queue." },
  { name: "title", type: "string", description: "Shown in every view and sent to the system\u2019s media controls." },
  { name: "artist", type: "string", description: "Shown under the title." },
  { name: "src", type: "string", description: "Anything an audio element plays: an MP3, AAC or Opus file, a blob URL, a stream." },
  { name: "cover", type: "string", description: "A square image. Without one the cover is a plain tile." },
  { name: "duration", type: "number", description: "Seconds. Shown until the file reports its own length, and in the queue for tracks that have not loaded yet." },
  { name: "peaks", type: "number[]", description: "The track\u2019s loudness over time, any number of samples from 0 to 1. Without them the scrubber draws bars of 1 height." },
  { name: "lyrics", type: "{ time: number; text: string }[]", description: "Lines in time order, time in seconds. A queue where no track has lyrics has no lyrics tab." },
];

export const musicPlayerScrubberProps: PropDef[] = [
  { name: "time", type: "MotionValue<number>", description: "Seconds into the track, as a motion value: the bars follow it without a render." },
  { name: "duration", type: "number", description: "Seconds." },
  { name: "peaks", type: "number[]", description: "Samples from 0 to 1, resampled to the bars that fit the width." },
  { name: "onSeek", type: "(time: number) => void", description: "Called once, when a drag is released or a key moves the position." },
  { name: "onScrub", type: "(time: number | null) => void", description: "Called with the time a drag is holding, then null on release." },
  { name: "disabled", type: "boolean", default: "false", description: "Stops pointer and keyboard seeking." },
  { name: "aria-label", type: "string", default: '"Seek"', description: "Names the slider." },
];

/** The page's tables in page order, titled as on the page. */
export const apiReference: ApiTable[] = [
  { title: "MusicPlayer", props: musicPlayerProps },
  { title: "MusicPlayerTrack", description: "The shape of 1 entry of tracks.", props: musicPlayerTrackProps },
  { title: "MusicPlayerScrubber", description: "The waveform slider, exported for a player you lay out yourself.", props: musicPlayerScrubberProps },
];
