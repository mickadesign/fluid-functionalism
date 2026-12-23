"use client";

// AGENTS.md, the skill and the guardrails: who tells the agent what, and when.
// Real text in a grid, so it reads the same on a phone and to a screen reader;
// only the arrows are drawn.

import type { ReactNode } from "react";
import Link from "next/link";
import { GUIDES } from "@/lib/docs/guardrails";
import { useShape } from "@/lib/shape-context";
import { cn } from "@/lib/utils";
import { AgentLogos } from "./agent-logos";
import { LINK } from "./rule-list";

function Node({ title, href, logos, children, accent, className }: { title: string; href?: string; logos?: ReactNode; children?: ReactNode; accent?: boolean; className?: string }) {
  const shape = useShape();
  return (
    <div
      className={cn(
        "flex flex-col border p-4 text-center",
        accent
          ? "border-[color:var(--fluid-accent,#6B97FF)] bg-[color-mix(in_oklab,var(--fluid-accent,#6B97FF)_8%,transparent)]"
          : "border-border",
        shape.container,
        className
      )}
    >
      {logos}
      <span className="text-site-subtitle text-foreground">{href ? <Link href={href} className={LINK}>{title}</Link> : title}</span>
      {children && <span className="text-site-body text-muted-foreground">{children}</span>}
    </div>
  );
}

/** An arrow on the middle of its column, its label beside it. */
function Arrow({ up, className, children }: { up?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn("grid grid-cols-2 items-center py-1 text-site-caption text-muted-foreground", className)}>
      <svg
        width={12}
        height={48}
        viewBox="0 0 12 48"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("translate-x-1/2 justify-self-end", up && "rotate-180")}
      >
        <path d="M6 1v46M1.5 42.5 6 47l4.5-4.5" />
      </svg>
      <span className="pl-4">{children}</span>
    </div>
  );
}

export function GuidesDiagram() {
  const { agents, skill, guardrails } = GUIDES;
  return (
    <div className="grid grid-cols-2 gap-x-4">
      <Node title={agents.title}>{agents.what}</Node>
      <Node title={skill.title} href={skill.href}>{skill.what}</Node>
      <Arrow>{agents.when}</Arrow>
      <Arrow>{skill.when}</Arrow>
      <Node title="Your agent" logos={<AgentLogos />} className="col-span-2">Writes the page.</Node>
      <Arrow>{guardrails.when}</Arrow>
      <Arrow up>{guardrails.back}</Arrow>
      <Node title={guardrails.title} accent className="col-span-2">{guardrails.what}</Node>
      <Arrow className="col-span-2">Nothing left to fix</Arrow>
      <Node title="Your page" className="col-span-2" />
    </div>
  );
}
