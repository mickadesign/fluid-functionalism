// The API reference of /docs/music-player: its PropsTable and the API section
// of /docs/music-player.md both read these, so the two cannot drift.
import type { ApiTable, PropDef } from "@/lib/docs/api/types";

export const musicPlayerProps: PropDef[] = [
  { name: "tracks", type: "MusicPlayerTrack[]", description: "The queue, in play order. 1 track drops Next, Previous and the queue." },
  { name: "trackId", type: "string", description: "The current track, controlled." },
  { name: "defaultTrackId", type: "string", default: "the first track", description: "The track to start on." },
  { name: "onTrackChange", type: "(track: MusicPlayerTrack) => void", description: "Called on every track change, also when one ends and the next starts." },
  { name: "view", type: '"mini" | "compact" | "card"', description: "The size, controlled." },
  { name: "defaultView", type: '"mini" | "compact" | "card"', default: '"card"', description: "The size to start in." },
  { name: "onViewChange", type: "(view: MusicPlayerView) => void", description: "Called when a button, a key or the handle changes the size." },
  { name: "defaultPanel", type: '"queue" | "lyrics" | null', default: "null", description: "Opens the card on the queue or the lyrics." },
  { name: "glow", type: '"off" | "cover" | "spread"', default: '"cover"', description: "Where the cover’s color shows: nowhere, around the cover, or under the whole player." },
  { name: "saveIcon", type: '"heart" | "star" | "plus" | false', default: '"heart"', description: "The save button beside the title. false removes it." },
  { name: "defaultLiked", type: "string[]", description: "Ids of the tracks saved at the start." },
  { name: "onLikedChange", type: "(ids: string[]) => void", description: "Called with every saved id when one is added or removed." },
  { name: "volumeControl", type: "boolean", default: "true", description: "The volume button, its slider and its keys." },
  { name: "defaultVolume", type: "number", default: "0.8", description: "From 0 to 1." },
  { name: "remotePlayback", type: "boolean", default: "true", description: "The AirPlay or Cast button, in browsers that have it." },
  { name: "pictureInPicture", type: "boolean", default: "true", description: "The button that floats the player in its own window, in browsers that have it." },
  { name: "reorderable", type: "boolean", default: "true", description: "Lets the queue be reordered, by drag or with ↑ and ↓ on a row’s grip." },
  { name: "onTracksChange", type: "(tracks: MusicPlayerTrack[]) => void", description: "Called with the tracks in their new order." },
  { name: "onPlayingChange", type: "(playing: boolean) => void", description: "Called when playback starts or stops, also from the system’s media keys." },
];

export const musicPlayerTrackProps: PropDef[] = [
  { name: "id", type: "string", description: "Unique in the queue." },
  { name: "title", type: "string", description: "The song’s name." },
  { name: "artist", type: "string", description: "Shown under the title." },
  { name: "src", type: "string", description: "Anything an audio element plays: a file, a blob URL, a stream." },
  { name: "cover", type: "string", description: "A square image. Without one, a plain tile." },
  { name: "duration", type: "number", description: "Seconds, shown until the file has loaded." },
  { name: "peaks", type: "number[]", description: "Loudness over time, samples from 0 to 1. Without them the card shows a plain seek line." },
  { name: "lyrics", type: "{ time: number; text: string }[]", description: "Lines in order, time in seconds." },
];

/** The page's tables in page order, titled as on the page. */
export const apiReference: ApiTable[] = [
  { title: "MusicPlayer", props: musicPlayerProps },
  { title: "MusicPlayerTrack", description: "The shape of 1 entry of tracks.", props: musicPlayerTrackProps },
];
