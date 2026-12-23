// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { ThinkingIndicator } from "@/registry/default/thinking-indicator";

afterEach(() => vi.unstubAllGlobals());

// The server can't know the visitor's setting, so the first client render has
// to match the moving version before the still one replaces it.
it("hydrates cleanly with reduced motion on, then holds still", async () => {
  // Off for the server render, on for the client. Motion caches the setting
  // and refreshes it on change, so its listeners are told too.
  let reduced = false;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    get matches() {
      return reduced && media.includes("prefers-reduced-motion");
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  const host = document.createElement("div");
  host.innerHTML = renderToString(<ThinkingIndicator />);
  reduced = true;
  listeners.forEach((listener) => listener());

  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, "error").mockImplementation((...args) => void errors.push(args));
  const root = await act(async () =>
    hydrateRoot(host, <ThinkingIndicator />, { onRecoverableError: (error) => errors.push(error) })
  );
  consoleError.mockRestore();
  expect(errors).toEqual([]);
  expect(host.querySelector("path")?.getAttribute("d")).toMatch(/^M 12 12 C 14 8\.5/);
  await act(async () => root.unmount());
});
