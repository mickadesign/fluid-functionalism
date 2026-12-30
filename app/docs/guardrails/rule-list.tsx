"use client";

import {
  Card,
  CardDescription,
  CardFooter,
  CardGroup,
  CardHeader,
  CardMedia,
  CardTitle,
} from "@/registry/default/card";
import { Badge } from "@/registry/default/badge";
import type { BEST_PRACTICES } from "@/lib/docs/guardrails";
import { hasVisual } from "@/lib/docs/guardrail-visual-ids";
import { useShape } from "@/lib/shape-context";
import { cn } from "@/lib/utils";
import { GUARDRAIL_VISUALS } from "./visuals";
import { useGuardrailIcons, type GuardrailIcon } from "@/lib/docs/guardrail-icons";

export interface OverviewRow {
  id: string;
  title: string;
  intro: string;
  count: number;
  icon: GuardrailIcon;
}

const ACCENT_TILE =
  "bg-[color-mix(in_oklab,var(--fluid-accent,#6B97FF)_16%,transparent)] [&_svg]:text-[color:var(--fluid-accent,#6B97FF)]";

/** A group's icon beside its section title: the tile of its overview card, so
 *  the jump lands on the picture you clicked. */
export function GroupIcon({ icon }: { icon: GuardrailIcon }) {
  return <CardMedia icon={useGuardrailIcons()[icon]} className={`${ACCENT_TILE} row-span-2 mb-0 self-start`} />;
}

/** Makes the jump about to follow a click on a #link a smooth scroll. The link
 *  stays the browser's: it still moves focus, updates the address and opens in
 *  a new tab. Only for that jump, so a Back or a page change stays instant. */
function glideToHash() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { style } = document.documentElement;
  style.scrollBehavior = "smooth";
  window.setTimeout(() => {
    style.scrollBehavior = "";
  }, 100);
}

/** The page's first view: a card per group, two a row and one on a
 *  phone (CardGroup takes a count, not breakpoints), each a jump to the
 *  group below, scrolled to like a table of contents click. */
export function GuardrailsOverview({ rows }: { rows: OverviewRow[] }) {
  const icons = useGuardrailIcons();
  return (
    <CardGroup columns={2} border="outlined" separated className="max-sm:grid-cols-1!">
      {rows.map((row) => (
        <Card key={row.id} href={`#${row.id}`} label={row.title} onClick={glideToHash}>
          <CardHeader>
            {/* CardMedia's `accent` steps aside on a card that lights on hover.
                Here the tile keeps it: the tint is an overlay, so it still
                reads on top of the highlight. */}
            <CardMedia icon={icons[row.icon]} className={ACCENT_TILE} />
            <CardTitle>{row.title}</CardTitle>
            <CardDescription>{row.intro}</CardDescription>
          </CardHeader>
          <CardFooter className="pointer-events-none mt-auto text-site-body text-muted-foreground">
            <span className="whitespace-nowrap tabular-nums">
              {row.count} {row.count === 1 ? "rule" : "rules"}
            </span>
          </CardFooter>
        </Card>
      ))}
    </CardGroup>
  );
}

export interface RuleView {
  id: string;
  number: number;
  name: string;
  why: string;
  /** The before/after, highlighted. A rule with a drawing has none. */
  html?: string;
}

/** The 2 or 3 lines that change, straight on the page: only the red and green
 *  lines have a fill. Not a CodeBlock: the examples are made up, so there is
 *  nothing to copy. */
function Diff({ html }: { html: string }) {
  const shape = useShape();
  return (
    <div
      className={cn(
        "rule-diff scroll-fade-x overflow-x-auto overscroll-x-contain font-mono text-site-caption text-foreground",
        "[&_pre]:w-max [&_pre]:min-w-full [&_pre]:bg-transparent! [&_pre]:[font:inherit]",
        shape.bg
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function RuleExample({ rule }: { rule: RuleView }) {
  if (hasVisual(rule.id)) {
    const Visual = GUARDRAIL_VISUALS[rule.id];
    return <Visual />;
  }
  return rule.html ? <Diff html={rule.html} /> : null;
}

const LIST = "divide-y divide-border/60 border-y border-border/60";

/** One group's rules, a line between each: the do or don't over its why, and
 *  under it a drawing or the lines that change. The number sits in an outlined
 *  tile the size of the group's icon tile, and everything lines up after it. */
export function RuleList({ rules }: { rules: RuleView[] }) {
  return (
    <ul className={LIST}>
      {rules.map((rule) => (
        <li key={rule.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 py-10 text-site-subtitle">
          <span className="text-center text-site-body tabular-nums text-muted-foreground">#{rule.number}</span>
          <h3 className="text-foreground">{rule.name}</h3>
          <div className="col-start-2 mt-1 flex min-w-0 flex-col gap-4">
            <p className="text-site-body text-muted-foreground">{rule.why}</p>
            <RuleExample rule={rule} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export const LINK =
  "text-foreground underline decoration-border underline-offset-4 outline-none transition-[text-decoration-color] duration-80 hover:decoration-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]";

/** Other people's rules and lessons: who made them, what they cover, whether
 *  they cost anything, and their own page for the details. */
export function BestPracticeList({ items }: { items: typeof BEST_PRACTICES }) {
  return (
    <ul className={LIST}>
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-1 py-6 text-site-subtitle">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-foreground">
              {item.title.map((part) =>
                typeof part === "string" ? (
                  part
                ) : (
                  <a key={part.href} href={part.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {part.label}
                  </a>
                )
              )}
            </h3>
            <Badge size="compact" color={item.price === "Free" ? "accent" : "gray"} className="shrink-0">{item.price}</Badge>
          </div>
          <p className="text-site-body text-muted-foreground">{item.why}</p>
        </li>
      ))}
    </ul>
  );
}
