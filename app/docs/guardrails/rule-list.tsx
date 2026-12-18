"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { useIcon } from "@/lib/icon-context";
import { surfaceClasses } from "@/registry/default/lib/surface-classes";
import { guardrailUrl, type Guardrail } from "@/lib/docs/guardrails";

/** One group of rules: a row per rule, each a link to the rule's own docs,
 *  under one fluid hover. */
export function RuleList({ rules }: { rules: Guardrail[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const hover = useFluidHover(listRef);
  const shape = useShape();
  return (
    <ul ref={listRef} className="relative -mx-3 flex flex-col gap-0.5" {...hover.handlers}>
      <FluidHoverHighlight hover={hover} className={shape.bg} />
      {rules.map((rule, i) => (
        <RuleRow key={rule.id} rule={rule} index={i} registerItem={hover.registerItem} />
      ))}
    </ul>
  );
}

function RuleRow({
  rule,
  index,
  registerItem,
}: {
  rule: Guardrail;
  index: number;
  registerItem: (index: number, element: HTMLElement | null) => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useRegisterFluidHoverItem(registerItem, index, ref);
  const shape = useShape();
  return (
    <li ref={ref} className="relative">
      <a
        href={guardrailUrl(rule)}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "flex flex-col gap-1 px-3 py-2.5 outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] sm:flex-row sm:items-baseline sm:gap-4",
          shape.bg,
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-site-body text-foreground" style={{ fontVariationSettings: fontWeights.semibold }}>
            {rule.name}
          </span>
          <span className="text-site-body text-muted-foreground">{rule.why}</span>
        </span>
        <span className="flex shrink-0 items-baseline gap-2 font-mono text-site-caption text-muted-foreground">
          {rule.shipped && <span className="font-sans">Shipped</span>}
          {rule.id}
        </span>
      </a>
    </li>
  );
}

export interface OverviewRow {
  id: string;
  title: string;
  intro: string;
  count: number;
}

/** The page's first view: every group on one card, its count on the right,
 *  each row a jump to the group below. */
export function GuardrailsOverview({ rows }: { rows: OverviewRow[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const hover = useFluidHover(listRef);
  const shape = useShape();
  return (
    <ul
      ref={listRef}
      className={cn("relative flex flex-col gap-0.5 p-1", shape.container, surfaceClasses(2, 2))}
      {...hover.handlers}
    >
      <FluidHoverHighlight hover={hover} className={shape.bg} />
      {rows.map((row, i) => (
        <OverviewItem key={row.id} row={row} index={i} registerItem={hover.registerItem} />
      ))}
    </ul>
  );
}

function OverviewItem({
  row,
  index,
  registerItem,
}: {
  row: OverviewRow;
  index: number;
  registerItem: (index: number, element: HTMLElement | null) => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useRegisterFluidHoverItem(registerItem, index, ref);
  const shape = useShape();
  const ChevronRight = useIcon("chevron-right");
  return (
    <li ref={ref} className="relative">
      <a
        href={`#${row.id}`}
        className={cn(
          "flex items-center gap-4 px-3 py-2.5 outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]",
          shape.bg,
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-site-body text-foreground" style={{ fontVariationSettings: fontWeights.semibold }}>
            {row.title}
          </span>
          <span className="text-site-body text-muted-foreground">{row.intro}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap text-site-body text-muted-foreground tabular-nums">
          {row.count} {row.count === 1 ? "rule" : "rules"}
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </a>
    </li>
  );
}
