/**
 * Installed components run in any React app (Vite, Remix, Astro...), not just
 * Next.js, so nothing under registry/ may import from "next". Links are plain
 * <a> elements.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = new URL("..", import.meta.url).pathname;

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx|ts)$/.test(entry.name) ? [path] : [];
  });
}

const NEXT_IMPORT = /from\s+["']next(\/[^"']*)?["']|import\(\s*["']next(\/[^"']*)?["']\s*\)/;

describe("registry is framework-agnostic", () => {
  it("no registry file imports from next", () => {
    const offenders = sourceFiles(join(ROOT, "registry"))
      .filter((file) => NEXT_IMPORT.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});
