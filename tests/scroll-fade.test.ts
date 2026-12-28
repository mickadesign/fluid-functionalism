/**
 * Chrome keeps the last value of a scroll animation that finished before its
 * scroller stopped overflowing, which left the first item faded with nothing
 * to scroll. The start fade never finishes: its range outlasts any scroller
 * and its keyframes are done after 0.01% of it. The CSS lives twice, here and
 * in what installs.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

it.each(["app/globals.css", "public/r/scroll-area.json", "public/r/base/scroll-area.json"])("the start fade never finishes in %s", (path) => {
  const css = read(path);
  const ends = css.match(/animation-range-end"?: "?[^;"]+/g)!;
  expect(ends).toHaveLength(2);
  for (const end of ends) expect(end).toContain("calc(var(--scroll-fade-size) * 10000), 100%");
  expect(css).toContain("0 calc(var(--scroll-divider-size) * 10000)");
  for (const name of ["sf-reveal-start", "sf-divider-start"]) {
    expect(css).toMatch(new RegExp(`@keyframes ${name}"?:? \\{[^}]*\\}[^}]*0\\.01%,\\s*to`));
  }
});
