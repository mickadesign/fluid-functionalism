"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardGroup,
  CardHeader,
  CardMedia,
  CardTitle,
} from "@/registry/default/card";
import { CodeBlock } from "@/registry/default/code-block";
import { useIcon } from "@/lib/icon-context";
import { useSize } from "@/lib/size-context";
import { cn } from "@/lib/utils";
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
  url: string;
  shipped?: boolean;
  installs?: boolean;
  example?: { file: string; fix: string; html: string };
}

/** One group's rules: a card each, the do or don't over its why, and the
 *  before/after under it. Not clickable, so no hover fill competes with the
 *  code; the rule id is the link. The number has a 44px column to itself, and
 *  everything else lines up after it. */
export function RuleCards({ rules }: { rules: RuleView[] }) {
  const { type } = useSize();
  return (
    <CardGroup border="outlined" fluidHover={false}>
      {rules.map((rule) => (
        <Card key={rule.id} className="pb-4">
          <CardHeader className="grid-cols-[2.75rem_minmax(0,1fr)] gap-x-0">
            <span className={cn(type.subtitle, "tabular-nums text-muted-foreground")}>#{rule.number}</span>
            <CardTitle>{rule.name}</CardTitle>
            <CardDescription className="col-start-2">{rule.why}</CardDescription>
            <span className="col-start-2 flex flex-wrap items-baseline gap-x-2 pt-1 font-mono text-site-caption text-muted-foreground">
              {(rule.installs || rule.shipped) && (
                <span className="font-sans">{rule.installs ? "In your project" : "Shipped"}</span>
              )}
              <a
                href={rule.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
              >
                {rule.id}
              </a>
            </span>
          </CardHeader>
          {rule.example && (
            <CardContent>
              <div className="pl-11">
                <CodeBlock title={rule.example.file} code={rule.example.fix}>
                  <div className="rule-diff -mx-[1em]" dangerouslySetInnerHTML={{ __html: rule.example.html }} />
                </CodeBlock>
              </div>
            </CardContent>
          )}
        </Card>
      ))}
    </CardGroup>
  );
}

/** The rules left off, a card per reason with the rules it covers. */
export function LeftOffCards({ groups }: { groups: { reason: string; why: string; ids: string[] }[] }) {
  return (
    <CardGroup border="outlined" fluidHover={false}>
      {groups.map((group) => (
        <Card key={group.reason} className="pb-4">
          <CardHeader>
            <CardTitle>{group.reason}</CardTitle>
            <CardDescription>{group.why}</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-site-caption text-muted-foreground">
            {group.ids.map((id) => `outtrue/${id}`).join(", ")}
          </CardContent>
        </Card>
      ))}
    </CardGroup>
  );
}
