"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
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
