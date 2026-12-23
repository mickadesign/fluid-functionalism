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
import type { OPEN_SOURCE } from "@/lib/docs/guardrails";
import { hasVisual } from "@/lib/docs/guardrail-visual-ids";
import { useShape } from "@/lib/shape-context";
import { useIcon } from "@/lib/icon-context";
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

/** A group's icon over its section title: the tile of its overview card, so
 *  the jump lands on the picture you clicked. mb-1 on the header's gap-2 is
 *  the card's own 12px. */
export function GroupIcon({ icon }: { icon: GuardrailIcon }) {
  return <CardMedia icon={useGuardrailIcons()[icon]} className={`${ACCENT_TILE} mb-1`} />;
}

/** The page's first view: a card per group, two a row and one on a
 *  phone (CardGroup takes a count, not breakpoints), each a jump to the
 *  group below. */
export function GuardrailsOverview({ rows }: { rows: OverviewRow[] }) {
  const icons = useGuardrailIcons();
  const ChevronRight = useIcon("chevron-right");
  return (
    <CardGroup columns={2} border="outlined" separated className="max-sm:grid-cols-1!">
      {rows.map((row) => (
        <Card key={row.id} href={`#${row.id}`} label={row.title}>
          <CardHeader>
            {/* CardMedia's `accent` steps aside on a card that lights on hover.
                Here the tile keeps it: the tint is an overlay, so it still
                reads on top of the highlight. */}
            <CardMedia icon={icons[row.icon]} className={ACCENT_TILE} />
            <CardTitle>{row.title}</CardTitle>
            <CardDescription>{row.intro}</CardDescription>
          </CardHeader>
          <CardFooter className="pointer-events-none mt-auto justify-between text-site-body text-muted-foreground">
            <span className="whitespace-nowrap tabular-nums">
              {row.count} {row.count === 1 ? "rule" : "rules"}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0" />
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
 *  under it a drawing or the lines that change. The number has a 44px column
 *  to itself, and everything else lines up after it. */
export function RuleList({ rules }: { rules: RuleView[] }) {
  return (
    <ul className={LIST}>
      {rules.map((rule) => (
        <li key={rule.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)] py-6 text-site-subtitle">
          <span className="tabular-nums text-muted-foreground">#{rule.number}</span>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h3 className="text-foreground">{rule.name}</h3>
              <p className="text-site-body text-muted-foreground">{rule.why}</p>
            </div>
            <RuleExample rule={rule} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const LINK =
  "text-foreground underline decoration-border underline-offset-4 outline-none transition-[text-decoration-color] duration-80 hover:decoration-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]";

/** Other people's rules: who wrote them, what they cover, and their own page
 *  for the details. */
export function OpenSourceList({ items }: { items: typeof OPEN_SOURCE }) {
  return (
    <ul className={LIST}>
      {items.map((item) => (
        <li key={item.title} className="flex flex-col gap-1 py-6 text-site-subtitle">
          <h3 className="text-foreground">{item.title}</h3>
          <p className="text-site-body text-muted-foreground">{item.why}</p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-site-body">
            {item.links.map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                {link.label}
              </a>
            ))}
          </p>
        </li>
      ))}
    </ul>
  );
}
