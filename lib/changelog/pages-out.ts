// No server imports: the DataTable demo reads these days on the client
// (ADDED in lib/docs/playgrounds/data-table-rows.ts), the sidebar's dots on
// the server (recentNew in lib/changelog/load.ts).

/** The day each docs page went out, its pull request merged on main, for
 *  every page since October 2026. The sidebar dots a page for 30 days from
 *  that day (NEW_FOR_DAYS), whichever release lists it, and the DataTable
 *  demo shows it as the page's Added day. Add a page the day it merges: the
 *  routine deletes AHEAD_OF_RELEASE entries, never these. */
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
  autocomplete: "2026-12-18",
  kbd: "2026-12-18",
  "number-field": "2026-12-18",
  toolbar: "2026-12-18",
  guardrails: "2026-12-28",
  "music-player": "2026-12-30",
};
