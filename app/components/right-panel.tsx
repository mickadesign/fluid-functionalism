"use client";

import { inKeyboardScope } from "@/lib/keyboard-scope";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spring } from "@/registry/default/lib/springs";
import { Button } from "@/registry/radix/button";
import { useShape } from "@/lib/shape-context";
import { useIcon } from "@/lib/icon-context";
import { RailHairline, RightRailTarget } from "@/lib/right-rail";
import { cn } from "@/lib/utils";
import { showShortcutToast } from "@/lib/docs/settings-toast";
import { Tooltip } from "@/registry/radix/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SettingsSentence } from "@/app/components/settings-sentence";

const REPO = "mickadesign/fluid-functionalism";

function formatStars(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return k % 1 === 0 ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(n);
}

/** GitHub mark, shaped as an IconComponent so it can ride Button's leadingIcon slot. */
function GitHubIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/** Standalone GitHub star-count button — rendered next to the "Make them yours" heading. */
// The count comes from the root layout, rendered on the server, so the button
// paints with its number. Only when that came back empty (GitHub slow or
// refusing) does the client ask, through /api/stars: that route shares one
// GitHub call a minute across visitors, where calling GitHub from the browser
// spent each visitor's own 60-an-hour limit, after which the count vanished.
const GitHubStarsContext = createContext<number | null>(null);

export function GitHubStarsProvider({
  stars,
  children,
}: {
  stars: number | null;
  children: ReactNode;
}) {
  return <GitHubStarsContext.Provider value={stars}>{children}</GitHubStarsContext.Provider>;
}

// One client fetch at a time, shared by every instance (right panel + the
// sidebar sheet's footer). A miss clears it, so the next mount asks again.
let cachedStars: number | null = null;
let starsPromise: Promise<number | null> | null = null;

function fetchStars(): Promise<number | null> {
  starsPromise ??= fetch("/api/stars")
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (typeof data?.stars === "number") cachedStars = data.stars;
      return cachedStars;
    })
    .catch(() => null)
    .then((count) => {
      if (count === null) starsPromise = null;
      return count;
    });
  return starsPromise;
}

export function GitHubStarButton() {
  const shapeCtx = useShape();
  const serverStars = useContext(GitHubStarsContext);
  const [fetchedStars, setFetchedStars] = useState<number | null>(cachedStars);
  const stars = serverStars ?? fetchedStars;

  useEffect(() => {
    if (serverStars !== null || cachedStars !== null) return;
    let cancelled = false;
    fetchStars().then((count) => {
      if (!cancelled && count !== null) setFetchedStars(count);
    });
    return () => {
      cancelled = true;
    };
  }, [serverStars]);

  return (
    <Button
      variant="ghost"
      size="sm"
      leadingIcon={GitHubIcon}
      aria-label="View on GitHub"
      className={shapeCtx.button}
      asChild
    >
      {/* A link, not window.open, so the address can be copied or opened
          in a new tab. */}
      <a href={`https://github.com/${REPO}`} target="_blank" rel="noopener noreferrer">
        {stars !== null && (
          <span style={{ fontVariantNumeric: "tabular-nums" }}>
            {formatStars(stars)}
          </span>
        )}
      </a>
    </Button>
  );
}

/** The author's avatar, shaped as an IconComponent so it can ride Button's
 *  leadingIcon slot the way the GitHub mark does. A face reads at 20px, not
 *  at the button's 14px icon size, so it ignores the size it is handed. */
const AVATAR_SIZE = 20;
function AuthorAvatar({ className }: { size?: number; className?: string }) {
  const size = AVATAR_SIZE;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 16px avatar, served as is
    <img
      src="/micka.png"
      alt=""
      width={size}
      height={size}
      className={cn(
        "shrink-0 rounded-full object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10",
        className
      )}
    />
  );
}

/** "Created by" on the left, the author on the right as a ghost button (the
 *  avatar and the handle), opening their X profile like the GitHub button
 *  opens the repo. The label is inset like the group labels. */
export function Credit({ className }: { className?: string }) {
  const shapeCtx = useShape();
  return (
    <div className={cn("flex items-center justify-between gap-2 pl-2", className)}>
      <p className="text-site-body text-muted-foreground">Created by</p>
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={AuthorAvatar}
        aria-label="@micka_design on X"
        className={shapeCtx.button}
        asChild
      >
        <a href="https://x.com/micka_design" target="_blank" rel="noopener noreferrer">
          @micka_design
        </a>
      </Button>
    </div>
  );
}

/** The settings as one sentence (settings-sentence.tsx): reused in the right
 *  column, the phone's settings menu and /demo. `credit={false}` where the
 *  host shows the credit elsewhere. `inset` (on by default) starts the text
 *  8px in, under the right panel's group label; the phone menu turns it
 *  off, so it starts under its heading. */
export function SettingsContent({
  credit = true,
  inset = true,
  className,
}: {
  credit?: boolean;
  inset?: boolean;
  /** The space above the sentence, which the host sets. */
  className?: string;
}) {
  return (
    <SettingsSentence
      inset={inset}
      className={className}
      credit={credit ? <Credit className={inset ? undefined : "pl-0"} /> : undefined}
    />
  );
}

/** Desktop-only right column that mirrors the left sidebar styling. */
// The panel's own read of the xl breakpoint (the concept screens mount it
// outside any SidebarProvider, so it can't borrow the sidebar's isMobile).
// The server and the first client render assume desktop.
const XL_QUERY = "(min-width: 1280px)";
function subscribeXl(onChange: () => void) {
  const mql = window.matchMedia(XL_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}
function useIsXl() {
  return useSyncExternalStore(
    subscribeXl,
    () => window.matchMedia(XL_QUERY).matches,
    () => true
  );
}
const subscribeNever = () => () => {};
/** False on the server and while hydrating, true after. Gates the
 *  xl-fade-block transition, so the panel is on screen at first paint
 *  instead of fading in on its own. */
function useIsClient() {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}

export function RightPanel() {
  // The bare "]" key shows/hides the panel — the mirror of the left rail's
  // "[" (the sidebar provider only ever claims its own side's key, so "]" is
  // free while no right-side Sidebar is mounted). Same guards as the other
  // site shortcuts: no modifiers, and typing surfaces own their keys.
  const [open, setOpen] = useState(true);
  const reduceMotion = useReducedMotion() ?? false;
  // The listener registers once; the ref keeps the current value in reach so
  // the toast can announce the RESULT without a setState-updater side effect.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Keys typed in a preview belong to the component in it.
      if (inKeyboardScope(e.target)) return;
      if (e.key !== "]") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Below xl the panel doesn't render — a shortcut that visibly does
      // nothing (but toasts and flips state) reads as broken.
      if (!window.matchMedia("(min-width: 1280px)").matches) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      )
        return;
      e.preventDefault();
      const next = !openRef.current;
      setOpen(next);
      showShortcutToast(
        "]",
        next ? "Properties panel expanded" : "Properties panel collapsed"
      );
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Below xl the panel also gives its width back while xl-fade-block fades
  // it, so the page slides into the space instead of snapping once
  // display:none lands (the exit tween matches the CSS fade's 160ms).
  const isXl = useIsXl();
  const isClient = useIsClient();
  const shown = open && isXl;
  const PanelRightIcon = useIcon("panel-right");

  return (
    <>
      {/* Collapsed, the panel leaves a way back in its own top-right spot —
          the same ghost trigger the sidebar uses, mirrored. */}
      <AnimatePresence>
        {!open && (
          <motion.div
            // Mirrors the left rail's reopen trigger: same top-4 inset from
            // its edge, same default trigger size.
            className="fixed top-4 right-4 z-[calc(var(--z-sticky,30)+1)] max-xl:hidden"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              transition: reduceMotion ? { duration: 0 } : spring.fast.exit,
            }}
            transition={reduceMotion ? { duration: 0 } : spring.fast}
          >
            <Tooltip
              side="left"
              content="Expand properties panel"
              shortcut="]"
            >
              <Button
                variant="ghost"
                size="icon"
                aria-label="Expand properties panel"
                onClick={() => setOpen(true)}
              >
                <PanelRightIcon />
              </Button>
            </Tooltip>
          </motion.div>
        )}
      </AnimatePresence>
    {/* Below xl the panel fades out where it stands: xl-fade-block keeps
        display:block through the fade (allow-discrete), so the panel holds
        its space and never covers the page, and the content widens into it
        once the fade ends. (Fixed positioning during the fade saved that
        second reflow, but left the panel over the content as the left
        sidebar collapsed under it.) The wrapper carries the fade/sticky so
        pages can stack a second panel (RightRailTarget) below the settings.
        xl-fade-block sets display:block at ≥xl, so the flex column lives on an
        inner wrapper (else it would override `flex` and drop the gap).
        The "]" toggle animates width/margin (the sidebar-shell technique: the
        outer collapses while the inner keeps its true width) so the page
        content reflows into the space instead of snapping. Its fade runs on
        the inner wrapper: an inline opacity on the outer one would outrank
        xl-fade-block's, and the panel would pop out below xl at full
        opacity instead of fading. */}
    <motion.div
      className="shrink-0 overflow-hidden sticky top-4 self-start mt-4 xl-fade-block max-xl:pointer-events-none"
      data-ready={isClient || undefined}
      initial={false}
      animate={{
        // 256px of panel plus 4px either side, which the negative left
        // margin and the trimmed right one give back: the clip (here and
        // the scroll area's) sits 4px out, so focus rings drawn 2px outside
        // the controls flush with the panel's edges aren't cut off.
        width: shown ? 264 : 0,
        marginLeft: shown ? -4 : 0,
        // 16px on the right, matching the 16px top (sticky top-4) and the
        // 16px the max-h calc leaves at the bottom — one even inset.
        marginRight: shown ? 12 : 0,
      }}
      transition={
        reduceMotion ? { duration: 0 } : shown ? spring.slow : spring.slow.exit
      }
      style={{ pointerEvents: open ? undefined : "none" }}
      // Collapsed is width:0 + opacity:0 — still in the DOM, so without
      // inert every control inside would stay tabbable and announced.
      inert={open ? undefined : true}
    >
      <motion.div
        className="w-[264px]"
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={
          reduceMotion ? { duration: 0 } : open ? spring.slow : spring.slow.exit
        }
      >
      {/* Taller stacks (settings + playground controls) scroll within the
          viewport instead of running past it — the house ScrollArea (quiet
          thumb on the overlay ramp), scroll-fade dissolving the clipped
          edges. The fade sits on the viewport itself, so it starts at the
          panel's true edge — any breathing room lives INSIDE the scroller,
          under the mask, never outside pushing the gradient down. */}
      {/* max-h leaves room for the credit pinned under the panel: its 32px
          row and 16px over it, on top of the 16px insets above and below. */}
      <ScrollArea viewportClassName="scroll-fade max-h-[calc(100svh-2rem-48px)]">
      {/* Groups stack like the left sidebar's: each later one brings its own
          16px (pt-4) above its label. */}
      <div className="flex flex-col px-1">
        {/* contain-inline-size: the rail's scroll area sizes to its content,
            so the card's one-line labels would widen it past the rail;
            contained, it takes the rail's width and the values truncate.
            A group like the left sidebar's: no card, a small label with the
            star count on its right, a hairline under it. On every page, the
            changelog included. */}
        <aside className="contain-inline-size">
          <div className="flex h-8 items-center justify-between pl-2">
            <h2 className="text-site-caption text-foreground">Make them yours</h2>
            <GitHubStarButton />
          </div>
          <RailHairline />
          {/* 20px on the hairline's 4: the sentence sits as far under it
              as the copy button sits under the sentence. */}
          <SettingsContent credit={false} className="pt-5" />
        </aside>

        {/* Page-owned slot — e.g. the Card doc's Playground controls. */}
        <RightRailTarget />
      </div>
      </ScrollArea>
      {/* The credit, pinned to the page's bottom-right corner in the panel's
          column: 16px off the bottom like the panel's 16px off the top, and
          fading with it. */}
      <Credit className="fixed bottom-4 right-4 h-8 w-64" />
      </motion.div>
    </motion.div>
    </>
  );
}
