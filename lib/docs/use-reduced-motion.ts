"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(QUERY);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/**
 * Whether the visitor asked for reduced motion, false on the server and
 * while hydrating. Motion's own hook answers true in the first client
 * render, so markup or a resting style that depends on it doesn't match the
 * server's HTML. Use this one there; Motion's is fine for transitions, which
 * never reach the HTML.
 */
export function useHydratedReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? false, () => false);
}
