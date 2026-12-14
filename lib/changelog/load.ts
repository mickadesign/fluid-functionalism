import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ChangelogFormatError, parseRelease, releaseEntries, type ChangeKind, type Release } from "@/lib/changelog/parse";
import type { ReleaseMarks } from "@/lib/changelog/marks";

// Server only: reads content/changelog/, for the page and /changelog.md at
// build, and for the root layout's New and Updated markers.

export const CHANGELOG_DIR = join(process.cwd(), "content", "changelog");
const FILE = /^(\d{4}-\d{2})\.md$/;

/** Every release, newest month first. Throws on a malformed file. */
export function loadReleases(dir = CHANGELOG_DIR): Release[] {
  return readdirSync(dir)
    .filter((name) => FILE.test(name))
    .sort()
    .reverse()
    .map((name) => {
      const release = parseRelease(readFileSync(join(dir, name), "utf8"), `content/changelog/${name}`);
      if (release.month !== FILE.exec(name)![1]) {
        throw new ChangelogFormatError(`content/changelog/${name}`, 2, "`month` does not match the file name");
      }
      return release;
    });
}

export interface AheadOfRelease {
  /** The month the pages landed in: `YYYY-MM`. */
  month: string;
  slugs: string[];
}

/** Docs pages that landed after the latest release, badged New ahead of the
 *  release that will list them. An entry lapses on its own once a release
 *  for its month exists, so nothing needs undoing on release day. Each page
 *  here also needs its day in PAGES_OUT, for the sidebar's dot. */
export const AHEAD_OF_RELEASE: AheadOfRelease[] = [
  // Merged in October 2026; the October release ships Friday 2026-11-06.
  { month: "2026-10", slugs: ["banner", "typography", "reveal", "calendar", "date-picker"] },
  { month: "2026-11", slugs: ["field", "checkbox", "input", "textarea", "breadcrumb", "context-menu", "data-table"] },
  { month: "2026-12", slugs: ["icons", "table-of-contents"] },
];

/** The day each docs page went out, its pull request merged on main, for
 *  every page since October 2026. The sidebar dots a page for NEW_FOR_DAYS
 *  from that day, whichever release lists it. Add a page the day it merges:
 *  the routine deletes AHEAD_OF_RELEASE entries, never these. */
export const PAGES_OUT: Record<string, string> = {
  banner: "2026-10-01",
  typography: "2026-10-05",
  reveal: "2026-10-22",
  calendar: "2026-10-25",
  "date-picker": "2026-10-25",
  checkbox: "2026-11-04",
  field: "2026-11-04",
  input: "2026-11-04",
  textarea: "2026-11-04",
  breadcrumb: "2026-11-08",
  "data-table": "2026-11-09",
  "context-menu": "2026-11-11",
  "code-block": "2026-11-15",
  icons: "2026-12-07",
  "table-of-contents": "2026-12-14",
};

/** How many days the sidebar dots a page after it went out. */
export const NEW_FOR_DAYS = 30;

const DAY = 24 * 60 * 60 * 1000;

let marksCache: ReleaseMarks | null = null;

/** The doc slugs the latest release marks: Updated for its Updated and
 *  Breaking entries (a page it lists as New is not also Updated), plus the
 *  pages listed ahead of the next release. Only the ahead pages get a New
 *  dot or badge (useReleaseMarks in lib/changelog/marks.tsx), so New means
 *  landed this month. Read once per server in production, where release
 *  files only change with a deploy; every request in development, so an
 *  edited release shows. */
export function latestMarks(dir = CHANGELOG_DIR, ahead = AHEAD_OF_RELEASE): ReleaseMarks {
  if (marksCache && process.env.NODE_ENV === "production") return marksCache;
  let marks: ReleaseMarks = { updated: [], ahead: [] };
  try {
    const latest = loadReleases(dir)[0];
    const pending = ahead.filter((a) => !latest || a.month > latest.month).flatMap((a) => a.slugs);
    if (latest) {
      const slugs = (kinds: ChangeKind[]) =>
        releaseEntries(latest)
          .filter((e) => kinds.includes(e.kind))
          .map((e) => (e.href ? /^\/docs\/([^/#?]+)/.exec(e.href)?.[1] : undefined))
          .filter((slug): slug is string => !!slug);
      const added = slugs(["new"]);
      marks = {
        updated: slugs(["updated", "breaking"]).filter((s) => !added.includes(s) && !pending.includes(s)),
        ahead: pending,
      };
    } else marks = { updated: [], ahead: pending };
  } catch (error) {
    // Every route's layout calls this: a missing or malformed release
    // costs the site its markers, never the page, and logs once per server.
    // tests/changelog.test.ts still fails the build on a malformed file.
    console.error("[changelog] New and Updated markers skipped:", error);
  }
  marksCache = marks;
  return marks;
}

/** The docs pages out in the last NEW_FOR_DAYS days, `now` included: the
 *  sidebar's dots. A page out on the 1st keeps its dot as long as one out
 *  on the 30th, whichever month its release comes in. Read on every
 *  request, so a dot goes out on its day without a deploy. */
export function recentNew(now = new Date(), out = PAGES_OUT, days = NEW_FOR_DAYS): string[] {
  const since = now.getTime() - days * DAY;
  return Object.entries(out)
    .filter(([, day]) => Date.parse(day) > since)
    .map(([slug]) => slug);
}
