"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useHydratedReducedMotion } from "@/lib/docs/use-reduced-motion";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { useShape } from "@/registry/default/lib/shape-context";
import { spring } from "@/registry/default/lib/springs";
import { Button } from "@/registry/radix/button";
import { Tooltip, TooltipGroup } from "@/registry/radix/tooltip";
import { useIcon } from "@/lib/icon-context";
import { useSizeVariant } from "@/lib/size-context";
import { TableOfContents } from "@/registry/default/table-of-contents";
import { useBase } from "@/lib/base-context";
import { docOrder } from "@/lib/docs/components";
import { CopyPromptButton } from "@/lib/docs/copy-prompt-button";
import { cn } from "@/lib/utils";
import {
  KIND_LABEL,
  type ChangeEntry,
  type ChangeKind,
  type ChangeRef,
  type Inline,
  type Release,
} from "@/lib/changelog/parse";
import { KIND_DOT } from "@/lib/changelog/kind-style";
import { BentoTileContext } from "@/app/components/bento-card";
import { PreviewPlaybackContext } from "@/lib/docs/preview-playback";
import { ANIMATED_PREVIEWS, ChangelogPreview, hasPreview, STAGE_PADDING } from "@/app/changelog/previews";
import { buildMigrationPrompt, monthLabel } from "@/lib/changelog/migration-prompt";
import type { EntryInstall } from "@/lib/changelog/install";
import { buildUpgradePrompt } from "@/lib/changelog/upgrade-prompt";

export type EntryView = ChangeEntry & {
  id: string;
  /** The Breaking diff, highlighted at build time. */
  diffHtml: string | null;
  /** What the entry installs, for the Copy migration prompt. */
  install: EntryInstall;
};

export type ReleaseView = Omit<Release, "groups"> & {
  groups: Array<{ kind: ChangeKind; entries: EntryView[] }>;
};

const REPO = "https://github.com/mickadesign/fluid-functionalism";

/** One pause for the whole page: previews play as they scroll into view
 *  until the visitor pauses any of them, which pauses them all; Play on any
 *  one resumes them all. Reduced motion starts the page paused. */
const PagePlaybackContext = createContext<{ paused: boolean; setPaused: (paused: boolean) => void }>({
  paused: false,
  setPaused: () => {},
});

export function ChangelogView({ releases }: { releases: ReleaseView[] }) {
  const reduceMotion = useHydratedReducedMotion();
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const paused = userPaused ?? reduceMotion;
  // Memoized: a new month in view re-renders this view, and a fresh object
  // would re-render every preview with it.
  const playback = useMemo(() => ({ paused, setPaused: setUserPaused }), [paused]);
  const ArrowRight = useIcon("arrow-right");
  const iconSize =
    useSizeVariant() === "compact" ? ("icon-compact" as const) : ("icon" as const);
  const next = docOrder[0];

  // The month in view, as the table of contents reads it from the scroll:
  // its timeline dot grows a step.
  const [activeMonth, setActiveMonth] = useState<string | null>(releases[0]?.month ?? null);
  const tocItems = useMemo(
    () => releases.map((release) => ({ id: release.month, label: monthLabel(release.month) })),
    [releases]
  );

  return (
    <PagePlaybackContext.Provider value={playback}>
      <div className="relative flex flex-col gap-8 px-6">
        <div>
          <div className="flex items-center justify-between gap-4">
            <h1
              className="text-site-display text-foreground leading-none"
              style={{ fontVariationSettings: fontWeights.bold }}
            >
              Changelog
            </h1>
            <div className="flex items-center gap-1 shrink-0 -my-2">
              {/* Prev and next share one gliding tooltip. */}
              <TooltipGroup>
                <Tooltip content="Introduction" shortcut="←">
                  <Button asChild variant="ghost" size={iconSize}>
                    <Link href="/docs" aria-label="Previous: Introduction">
                      <ArrowRight className="rotate-180" />
                    </Link>
                  </Button>
                </Tooltip>
                {next && (
                  <Tooltip content={next.name} shortcut="→">
                    <Button asChild variant="ghost" size={iconSize}>
                      <Link href={`/docs/${next.slug}`} aria-label={`Next: ${next.name}`}>
                        <ArrowRight />
                      </Link>
                    </Button>
                  </Tooltip>
                )}
              </TooltipGroup>
            </div>
          </div>
          {/* /changelog.md is the same page as one Markdown file, for an
              agent; agents also find it from the page's <head>. */}
          <p className="mt-2 text-site-body text-muted-foreground">
            Every change, month by month. A release lands on the first Friday.{" "}
            <a
              href="/changelog.md"
              className="rounded-sm text-foreground underline decoration-border underline-offset-4 outline-none transition-[text-decoration-color] duration-80 hover:decoration-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
            >
              View as Markdown
            </a>
            .
          </p>
          {/* For an agent doing the upgrade: the skill first, then the same
              job by hand (lib/changelog/upgrade-prompt.ts). */}
          <CopyPromptButton
            label="Copy upgrade prompt"
            variant="secondary"
            prompt={buildUpgradePrompt()}
            className="mt-4"
          />
        </div>

        <div className="flex flex-col">
          {releases.map((release, i) => (
            <div key={release.month} className="relative pl-6">
              <TimelineMark first={i === 0} active={release.month === activeMonth} />
              {/* A hairline between months, 64px on each side. Space only goes
                  above a block (see /docs/typography): pt-16 above the line,
                  and the section's own pt-16 below it. */}
              {i > 0 && (
                <div aria-hidden className="pt-16">
                  {/* -ml-[22px]: back across the 24px gutter to the timeline's
                      line at 2px, so the hairline branches off it. */}
                  {/* eslint-disable-next-line no-restricted-syntax -- the hairline has to reach the timeline, outside this column */}
                  <div className="-ml-[22px] border-t border-border" />
                </div>
              )}
              <ReleaseSection divided={i > 0} release={release} />
            </div>
          ))}
        </div>

        {/* The months as a table of contents in the page's left margin,
            12px before the column. A column the page's height holds it, and
            sticky top-1/2 keeps it at the middle of the view the whole way
            down. A phone has no margin: there the rail would crowd the
            timeline, so it starts where the margin does. */}
        <div className="pointer-events-none absolute inset-y-0 right-full mr-3 max-md:hidden">
          <TableOfContents
            items={tocItems}
            onActiveChange={setActiveMonth}
            className="pointer-events-auto sticky top-1/2 -translate-y-1/2"
          />
        </div>
      </div>
    </PagePlaybackContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// The timeline: a dot on each month's heading, joined by one line down the
// 24px gutter. Each month draws its own stretch of the line: the first
// starts at its dot, and the last runs on to the end of the page.
// ---------------------------------------------------------------------------

/** Where a month's dot sits, from the top of its block: the middle of the
 *  title line, below the divider's 64px + 1px + 64px when there is one. */
const DOT_Y = "calc(var(--lh-site-title, 22px) / 2)";
const DOT_Y_DIVIDED = "calc(8rem + 1px + var(--lh-site-title, 22px) / 2)";

function TimelineMark({ first, active }: { first: boolean; active: boolean }) {
  const reduceMotion = useReducedMotion() ?? false;
  const dotY = first ? DOT_Y : DOT_Y_DIVIDED;
  return (
    <>
      <span
        aria-hidden
        className="absolute bottom-0 left-[2px] w-px bg-border"
        style={{ top: first ? dotY : 0 }}
      />
      {/* A filled dot for the month in the foreground color, the strongest
          on the page, so it reads over the faint line and apart from the
          entries' colored dots. 5px at 0 centers it on the line, with the
          same 3px gap the entry dots keep. The month the table of contents
          marks grows a step. */}
      <motion.span
        aria-hidden
        className="absolute left-0 size-[5px] -translate-y-1/2 rounded-full bg-foreground ring-[3px] ring-background"
        style={{ top: dotY }}
        initial={false}
        animate={{ scale: active ? 1.3 : 1 }}
        transition={reduceMotion ? { duration: 0 } : spring.moderate}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// One month
// ---------------------------------------------------------------------------

function ReleaseSection({ release, divided }: { release: ReleaseView; divided: boolean }) {
  return (
    <section
      id={release.month}
      aria-labelledby={`${release.month}-title`}
      // Below xl the sidebar trigger floats at the top-left, so an anchor
      // jump lands under it instead of behind it.
      className={cn("scroll-mt-16 xl:scroll-mt-8", divided && "pt-16")}
    >
      <MonthHeading release={release} />
      <h3
        className="mt-2 text-site-subtitle text-foreground"
        style={{ fontVariationSettings: fontWeights.semibold }}
      >
        {release.title}
      </h3>
      {release.intro && (
        <p className="mt-2 text-site-body text-muted-foreground">
          <InlineText inline={release.intro} />
        </p>
      )}
      {release.groups.map((group) => (
        <KindGroup key={group.kind} kind={group.kind} entries={group.entries} month={release.month} />
      ))}
    </section>
  );
}

/** The month as the section title, a link beside it that copies the
 *  month's URL, and the release date on the right. */
function MonthHeading({ release }: { release: ReleaseView }) {
  const LinkIcon = useIcon("link");
  const Check = useIcon("check");
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  const copy = async () => {
    const url = `${window.location.origin}/changelog#${release.month}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return;
    }
    setCopied(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group/month flex items-center gap-2">
      <h2
        id={`${release.month}-title`}
        className="text-site-title text-foreground"
        style={{ fontVariationSettings: fontWeights.semibold }}
      >
        <time dateTime={release.month}>{monthLabel(release.month)}</time>
      </h2>
      <a
        href={`#${release.month}`}
        onClick={(e) => {
          e.preventDefault();
          window.history.replaceState(window.history.state, "", `${window.location.search}#${release.month}`);
          void copy();
        }}
        aria-label={`Copy link to ${monthLabel(release.month)}`}
        className="relative grid size-5 place-items-center after:absolute after:-inset-0.5 after:content-[''] rounded-[min(6px,var(--shape-input-radius,6px))] text-muted-foreground opacity-0 outline-none transition-opacity duration-80 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] group-hover/month:opacity-100 max-sm:opacity-100"
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={copied ? "check" : "link"}
            className="grid place-items-center"
            initial={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: spring.fast }}
            exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)", transition: spring.fast.exit }}
          >
            {copied ? <Check className="size-3.5" /> : <LinkIcon className="size-3.5" />}
          </motion.span>
        </AnimatePresence>
        <span className="sr-only" aria-live="polite">
          {copied ? "Link copied" : ""}
        </span>
      </a>
    </div>
  );
}

// ---------------------------------------------------------------------------
// A kind group: a hairline, the kind's name, then its entries
// ---------------------------------------------------------------------------

function KindGroup({ kind, entries, month }: { kind: ChangeKind; entries: EntryView[]; month: string }) {
  return (
    // A hairline above every group, the first one included, so it also
    // closes the month's header: 40px on each side, inside the content
    // column so it stays clear of the timeline. Space only goes above a
    // block.
    <div className="pt-10">
      <div aria-hidden className="border-t border-border" />
      <h4
        className="flex items-baseline gap-2 pt-10 text-site-subtitle text-foreground"
        style={{ fontVariationSettings: fontWeights.semibold }}
      >
        {KIND_LABEL[kind]}
        <span
          className="text-site-caption text-muted-foreground tabular-nums"
          style={{ fontVariationSettings: fontWeights.normal }}
        >
          {entries.length}
        </span>
      </h4>
      <div className="mt-2 flex flex-col">
        {entries.map((entry, i) => (
          <Entry key={entry.id} entry={entry} month={month} first={i === 0} />
        ))}
      </div>
    </div>
  );
}

/** The kind's color on the timeline, level with an entry's name. The name
 *  line starts 24px right of the line, so -24px puts this 5px dot's center
 *  on it; the 3px ring of page color keeps the line from touching it. Sits
 *  in a `relative` name line. */
function KindDot({ kind }: { kind: ChangeKind }) {
  return (
    // The outer span is the page color, so Updated's translucent gray reads
    // as the line's own color instead of letting the line show through.
    <span
      aria-hidden
      className="absolute -left-6 top-1/2 size-[5px] -translate-y-1/2 rounded-full bg-background ring-[3px] ring-background"
    >
      <span className={cn("block size-full rounded-full", KIND_DOT[kind])} />
    </span>
  );
}

// ---------------------------------------------------------------------------
// An entry: the name links to its page (the arrow nudges on hover), the refs
// on the right, the sentence under them. New entries add the live preview
// their Showcase tile has; Breaking entries add the diff and a migration
// prompt.
// ---------------------------------------------------------------------------

function Entry({ entry, month, first }: { entry: EntryView; month: string; first: boolean }) {
  const shape = useShape();
  const { base } = useBase();
  // A preview that animates by itself plays once its stage scrolls into
  // view, unless the visitor paused the page.
  const { paused, setPaused } = useContext(PagePlaybackContext);
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef, { amount: 0.35 });
  const playing = inView && !paused;
  // The preview's code loads once its stage is within 600px of the
  // viewport, so it is ready by the time it scrolls in.
  const near = useInView(stageRef, { once: true, margin: "600px 0px" });
  const PlayIcon = useIcon("play");
  const PauseIcon = useIcon("pause");
  const ArrowRight = useIcon("arrow-right");
  const iconSize =
    useSizeVariant() === "compact" ? ("icon-compact" as const) : ("icon" as const);
  const slug = entry.href ? /^\/docs\/([^/#]+)$/.exec(entry.href)?.[1] : undefined;
  const staged = entry.kind === "new" && slug !== undefined && hasPreview(slug);
  const animated = slug ? ANIMATED_PREVIEWS.has(slug) : false;

  return (
    // Space only goes above a block: 24px between entries, 4px under the
    // name, 12px above a diff or a stage.
    <article className={cn(!first && "pt-6")}>
      <div className="flex items-center justify-between gap-4 pt-2">
        <h5 className="relative text-site-body text-foreground">
          <KindDot kind={entry.kind} />
          {entry.href ? (
            <Link
              href={entry.href}
              className="group/name inline-flex items-center gap-1.5 rounded-[min(6px,var(--shape-input-radius,6px))] outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
            >
              {entry.name}
              <ArrowRight className="size-3.5 text-muted-foreground transition-[color,translate] duration-80 group-hover/name:translate-x-0.5 group-hover/name:text-foreground" />
            </Link>
          ) : (
            entry.name
          )}
        </h5>
        <div className="-mr-1.5 flex items-center">
          {entry.refs.map((ref) => (
            <RefChip key={ref.type === "pr" ? ref.number : ref.sha} gitRef={ref} />
          ))}
        </div>
      </div>
      <p className="mt-1 text-site-body text-muted-foreground">
        <InlineText inline={entry.text} />
      </p>
      {entry.diffHtml && (
        <div className="mt-3 flex flex-col items-start gap-3">
          <div
            className="changelog-diff w-full overflow-x-auto rounded-[var(--shape-input-radius,8px)] border border-border text-site-caption [&_pre:focus-visible]:outline-offset-[-1px]"
            dangerouslySetInnerHTML={{ __html: entry.diffHtml }}
          />
          <CopyPromptButton
            label="Copy migration prompt"
            variant="ghost"
            prompt={buildMigrationPrompt({ entry, month, install: entry.install, base })}
          />
        </div>
      )}
      {staged && (
        <div
          ref={stageRef}
          // Keys typed in here reach the component, not the site's shortcuts.
          data-keyboard-scope=""
          className={cn("bento-card-border relative mt-3 overflow-hidden border", shape.container)}
        >
          {animated && (
            <Tooltip content={paused ? "Play all previews" : "Pause all previews"} side="top">
              <Button
                variant="ghost"
                size={iconSize}
                className="absolute right-2 top-2 z-10"
                aria-label={paused ? "Play all previews" : "Pause all previews"}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <PlayIcon /> : <PauseIcon />}
              </Button>
            </Tooltip>
          )}
          {/* The tile context trims previews built for the Showcase to its
              300px rows. */}
          <BentoTileContext.Provider value>
            <PreviewPlaybackContext.Provider value={playing}>
              <div className={cn("flex min-h-[260px] items-center justify-center", STAGE_PADDING[slug!] ?? "px-6 py-12")}>
                {near && <ChangelogPreview slug={slug!} />}
              </div>
            </PreviewPlaybackContext.Provider>
          </BentoTileContext.Provider>
        </div>
      )}
    </article>
  );
}

function RefChip({ gitRef }: { gitRef: ChangeRef }) {
  const pr = gitRef.type === "pr";
  return (
    <a
      href={pr ? `${REPO}/pull/${gitRef.number}` : `${REPO}/commit/${gitRef.sha}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={pr ? `Pull request ${gitRef.number} on GitHub` : `Commit ${gitRef.sha} on GitHub`}
      className="flex h-5 items-center rounded-[min(6px,var(--shape-input-radius,6px))] px-1.5 font-mono text-site-caption tabular-nums text-muted-foreground outline-none transition-colors duration-80 hover:bg-active hover:text-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
    >
      <span className="[text-box:trim-both_cap_alphabetic]">
        {pr ? `#${gitRef.number}` : gitRef.sha.slice(0, 7)}
      </span>
    </a>
  );
}

function InlineText({ inline }: { inline: Inline[] }) {
  return (
    <>
      {inline.map((part, i) =>
        part.type === "code" ? <code key={i}>{part.value}</code> : <span key={i}>{part.value}</span>
      )}
    </>
  );
}
