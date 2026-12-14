"use client";

import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import { filtersHiddenCookie } from "@/lib/docs/site-settings";

const FiltersPreferenceContext = createContext<{ hidden: () => boolean | null; save: (hidden: boolean) => void } | null>(null);

/**
 * Docs-site-only: the reader's choice to show or hide a table's filter
 * chips, kept in the `ff_filters` cookie (the root layout reads it back) and
 * shared by every table on the site. A table reads it as it mounts; pressing
 * one table's button does not move the others on the page.
 */
export function FiltersPreferenceProvider({ defaultHidden, children }: { defaultHidden: boolean | null; children: ReactNode }) {
  const hidden = useRef(defaultHidden);
  const value = useMemo(
    () => ({
      hidden: () => hidden.current,
      save: (next: boolean) => {
        hidden.current = next;
        document.cookie = filtersHiddenCookie(next);
      },
    }),
    []
  );
  return <FiltersPreferenceContext.Provider value={value}>{children}</FiltersPreferenceContext.Provider>;
}

/** The two useDataTable options that keep the filters row as the reader
 *  left it: spread them into the hook. `start` is the table's own start,
 *  used until the reader has chosen. Outside the provider (tests, the OG
 *  stage) it is `start`, and nothing is saved. */
export function useFiltersPreference(start = false) {
  const ctx = useContext(FiltersPreferenceContext);
  const onFiltersHiddenChange = useCallback((hidden: boolean) => ctx?.save(hidden), [ctx]);
  return { filtersHidden: ctx?.hidden() ?? start, onFiltersHiddenChange };
}
