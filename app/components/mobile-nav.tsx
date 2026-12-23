"use client";

import { inKeyboardScope } from "@/lib/keyboard-scope";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useHydratedReducedMotion } from "@/lib/docs/use-reduced-motion";
import { spring } from "@/registry/default/lib/springs";
import { surfaceClasses } from "@/registry/default/lib/surface-classes";
import { SurfaceProvider } from "@/lib/surface-context";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { useIcons } from "@/lib/icon-context";
import { DropdownEmpty, DropdownSearch } from "@/components/ui/dropdown-search";
import { MobileSettings, SiteNav } from "@/app/components/sidebar";
import { componentList, systemNavList } from "@/lib/docs/components";

// ---------------------------------------------------------------------------
// The site's navigation below the rail's breakpoint: a bar floating over the
// bottom of the page, in reach of the thumb. On the left, a pill names the
// page you are on; pressing it opens every page in a menu above it, which
// scrolls inside its own height under a search field that filters the rows
// as you type. On the right, the settings, in a menu above their button.
// Either control stays where it is while its menu is open, and turns into
// the close for it.
// ---------------------------------------------------------------------------

const TOP_LEVEL: Record<string, string> = {
  "/": "Showcase",
  "/docs": "Introduction",
  "/changelog": "Changelog",
};

function pageName(pathname: string): string {
  if (TOP_LEVEL[pathname]) return TOP_LEVEL[pathname];
  const slug = pathname.startsWith("/docs/") ? pathname.slice("/docs/".length) : null;
  const entry = slug && [...systemNavList, ...componentList].find((e) => e.slug === slug);
  return entry ? entry.name : "Menu";
}

/** Both floating controls, 48px tall, behaving as the library's icon button
 *  does (registry/…/button.tsx): the same root, its focus ring, and glyphs
 *  that draw a step heavier under the pointer. The surface is a layer of its
 *  own (FloatingSurface), so a press can move it. */
const FLOATING = cn(
  "group pointer-events-auto relative isolate flex h-12 shrink-0 items-center text-foreground",
  "cursor-pointer select-none whitespace-nowrap outline-none",
  "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]",
  "[&_svg]:stroke-[1.5] [&_svg]:transition-[stroke-width] [&_svg]:duration-80 hover:[&_svg]:stroke-[2]"
);

/** The controls' surface: the page's own, lifted. Pressed, it draws in by
 *  1px a side, at the Button's pace (80ms down, 180ms back up). The Button
 *  gets there by collapsing a 1px spread of its fill; this surface has a
 *  lit edge and an outline of its own, so the whole layer moves instead. */
const SURFACE = cn(
  "pointer-events-none absolute inset-0 rounded-[inherit] group-active:inset-px",
  "transition-[inset] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] group-active:duration-80",
  surfaceClasses(3, 5)
);

/** The surface, and over it the ghost button's fill: under the pointer,
 *  pressed, and held at the pressed step while the control's menu is open. */
function FloatingSurface({ held }: { held: boolean }) {
  return (
    <span aria-hidden className={SURFACE}>
      <span
        className={cn(
          "absolute inset-0 rounded-[inherit] transition-[background-color] duration-80",
          held ? "bg-active" : "group-hover:bg-hover group-active:bg-active"
        )}
      />
    </span>
  );
}

/** As tall as a menu gets: it starts 8px above the bar's controls, and
 *  leaves the top of the page clear. */
const MENU_MAX_H = "min(34rem, calc(100svh - 9.5rem))";
/** Room for the pill beside the settings button (the bar's two 24px insets,
 *  its 12px gap, the 48px button), so a long page name truncates. */
const PILL_MAX_W = "calc(100vw - 6.75rem)";

type Menu = "pages" | "settings";

// The system's icon swap: two layers in one cell, crossfading with a touch
// of blur and scale. Tweens on purpose, so the arriving one always outlasts
// the leaving one.
const SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };
const ENTER = { type: "tween", duration: spring.fast.duration, ease: "easeOut" } as const;
const LEAVE = { type: "tween", ...spring.fast.exit, ease: "easeIn" } as const;

/** One layer of a swap. `still` keeps it from scaling: a glyph may shrink
 *  as it leaves, a label would only look squeezed. */
function Swap({
  away,
  still = false,
  className,
  style,
  children,
}: {
  away: boolean;
  still?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const reduceMotion = useHydratedReducedMotion();
  return (
    <motion.span
      aria-hidden={away || undefined}
      className={className}
      style={style}
      initial={false}
      animate={
        away
          ? {
              opacity: 0,
              scale: still || reduceMotion ? 1 : 0.6,
              filter: reduceMotion ? "blur(0px)" : "blur(4px)",
            }
          : SHOWN
      }
      transition={away ? LEAVE : ENTER}
    >
      {children}
    </motion.span>
  );
}

/** A menu opening above the control it belongs to, growing from that
 *  control's corner. */
/** The menus' surface, a popover's: what opens inside them (a select's
 *  list, the accent picker) reads it and lands a step above. */
const MENU_SURFACE = 3;

function BarMenu({
  id,
  label,
  side,
  children,
}: {
  id: string;
  label: string;
  side: "left" | "right";
  children: ReactNode;
}) {
  const shape = useShape();
  const reduceMotion = useReducedMotion() ?? false;
  return (
    <motion.div
      id={id}
      role="dialog"
      aria-label={label}
      className={cn(
        "pointer-events-auto absolute bottom-[calc(100%+0.5rem)] flex flex-col overflow-hidden",
        // 288px: the settings inside get the 256px the right panel gives
        // them.
        "w-[min(18rem,calc(100vw-3rem))]",
        side === "left" ? "left-0 origin-bottom-left" : "right-0 origin-bottom-right",
        shape.container,
        surfaceClasses(MENU_SURFACE, 6)
      )}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{
        opacity: 0,
        ...(reduceMotion ? null : { scale: 0.98 }),
        transition: spring.moderate.exit,
      }}
      transition={spring.moderate}
    >
      <SurfaceProvider value={MENU_SURFACE}>{children}</SurfaceProvider>
    </motion.div>
  );
}

/** The pill naming the page you are on. While its menu is open it draws in
 *  to a round close button, the same size as the settings one. */
function PagePill({
  buttonRef,
  name,
  open,
  menuId,
  round,
  onClick,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  name: string;
  open: boolean;
  menuId: string;
  round: string;
  onClick: () => void;
}) {
  const icons = useIcons();
  const reduceMotion = useReducedMotion() ?? false;
  const Chevrons = icons["chevrons-up-down"];
  const Close = icons.x;

  // The pill's own width, read from a copy of its content that never
  // changes shape: the width springs between it and the 48px circle, never
  // to "auto".
  const sizerRef = useRef<HTMLSpanElement>(null);
  const [natural, setNatural] = useState<number | null>(null);
  useEffect(() => {
    const sizer = sizerRef.current;
    if (!sizer) return;
    const measure = () => setNatural(Math.ceil(sizer.getBoundingClientRect().width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sizer);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      aria-label={`${name}, change page`}
      onClick={onClick}
      className={cn(FLOATING, round, "text-site-body")}
      style={{ fontVariationSettings: fontWeights.semibold, maxWidth: PILL_MAX_W }}
      initial={false}
      animate={natural === null ? undefined : { width: open ? 48 : natural }}
      // Drawing in is the exit tween, which cannot dip under the circle;
      // the way back out rides the spring.
      transition={
        reduceMotion ? { duration: 0 } : open ? spring.moderate.exit : spring.moderate
      }
    >
      <FloatingSurface held={open} />
      {/* The clip is the content's, not the pill's: the surface casts its
          shadow past the pill's edge. */}
      <span className="relative flex h-full w-full items-center overflow-hidden rounded-[inherit]">
        <span
          ref={sizerRef}
          aria-hidden
          className="pointer-events-none invisible absolute left-0 top-0 flex w-max items-center gap-2 pl-5 pr-3.5"
        >
          <span>{name}</span>
          <span className="size-4 shrink-0" />
        </span>
        {/* Held at the pill's full width, so the name is clipped by the
            closing pill rather than truncated letter by letter. */}
        <Swap
          away={open}
          still
          className="flex min-w-0 shrink-0 items-center gap-2 pl-5 pr-3.5"
          style={natural === null ? undefined : { width: `min(${natural}px, ${PILL_MAX_W})` }}
        >
          <span className="truncate">{name}</span>
          <Chevrons size={16} className="shrink-0 text-muted-foreground" />
        </Swap>
        <Swap away={!open} className="absolute left-0 top-0 grid size-12 place-items-center">
          <Close size={20} />
        </Swap>
      </span>
    </motion.button>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const icons = useIcons();
  const shape = useShape();
  const [open, setOpen] = useState<Menu | null>(null);
  const [query, setQuery] = useState("");
  // A mouse gets the field ready to type in; a touch screen would answer
  // with its keyboard, over a list you may only want to read.
  const [focusSearch] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
  const pagesId = useId();
  const settingsId = useId();
  const barRef = useRef<HTMLDivElement>(null);
  const pagesTriggerRef = useRef<HTMLButtonElement>(null);
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const searching = query.trim() !== "";

  // Picking a page closes the menu.
  useEffect(() => {
    setOpen(null);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Keys typed in a preview belong to the component in it.
      if (inKeyboardScope(e.target)) return;
      if (e.key !== "Escape") return;
      // A select or a picker opened from the settings lives outside the bar,
      // and closes itself first.
      const target = e.target instanceof Element ? e.target : null;
      if (target && target !== document.body && !barRef.current?.contains(target)) return;
      setOpen(null);
      (open === "pages" ? pagesTriggerRef : settingsTriggerRef).current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open !== "pages") return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    // What each keystroke finds starts at the top, under the field.
    if (query.trim()) scroller.scrollTop = 0;
    // The whole list opens on the page you are on, not at the top of forty
    // rows.
    else
      scroller
        .querySelector('[aria-current="page"], [data-active="true"]')
        ?.scrollIntoView({ block: "center" });
  }, [open, query]);

  const Sliders = icons["sliders-horizontal"];
  const Close = icons.x;
  // The pill and the settings button are round only when the site is set to
  // pill. Otherwise they take the menus' own corners (12px rounded, 1px
  // sharp): they float the way the menus above them do.
  const round = shape.variant === "pill" ? "rounded-full" : shape.container;
  const toggle = (menu: Menu) => setOpen((v) => (v === menu ? null : menu));

  return (
    <>
      {/* A press anywhere else closes the menu, and goes no further. */}
      {open && (
        <div
          aria-hidden
          className="xl:hidden fixed inset-0 z-[calc(var(--z-sticky,30)+1)]"
          onClick={() => setOpen(null)}
        />
      )}
      <div
        ref={barRef}
        className={cn(
          "xl:hidden pointer-events-none fixed inset-x-0 bottom-0 z-[calc(var(--z-sticky,30)+2)]",
          // The page content's own 24px at the sides.
          "flex items-end justify-between gap-3 px-6 pt-3",
          "pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        )}
      >
        <nav aria-label="Site" className="relative flex min-w-0">
          <PagePill
            buttonRef={pagesTriggerRef}
            name={pageName(pathname)}
            open={open === "pages"}
            menuId={pagesId}
            round={round}
            onClick={() => toggle("pages")}
          />

          <AnimatePresence>
            {open === "pages" && (
              <BarMenu id={pagesId} label="Pages" side="left">
                {/* A set height, not a ceiling: the field stays where it is
                    while the rows under it come and go. */}
                <div className="flex min-h-0 flex-col" style={{ height: MENU_MAX_H }}>
                  {/* The menus' own search field, here over the pages: it
                      filters them by name. Its icon starts where the rows'
                      names do, 16px in. */}
                  <DropdownSearch
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Search"
                    aria-label="Search pages"
                    autoFocus={focusSearch}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowDown") return;
                      const first = scrollerRef.current?.querySelector<HTMLElement>("a[href]");
                      if (!first) return;
                      e.preventDefault();
                      first.focus();
                    }}
                    className="relative m-0 h-12 bg-transparent px-4 py-0"
                  />
                  {/* The field's own rule is the line the rows pass under.
                      The edge fade is the whole list's: once rows it found
                      stop overflowing, its scroll timeline goes quiet and
                      Chrome holds the last fade over the first of them. */}
                  <div
                    ref={scrollerRef}
                    className={cn(
                      "min-h-0 flex-1 overflow-y-auto overscroll-contain py-1",
                      !searching && "scroll-fade"
                    )}
                  >
                    <SiteNav
                      query={query}
                      // Under the field, where a keyboard leaves it in view.
                      empty={<DropdownEmpty className="my-0">Nothing matches.</DropdownEmpty>}
                    />
                  </div>
                </div>
              </BarMenu>
            )}
          </AnimatePresence>
        </nav>

        {/* "Make them yours", the right panel's settings on a small screen. */}
        <div className="relative flex shrink-0">
          <button
            ref={settingsTriggerRef}
            type="button"
            aria-label="Settings"
            aria-haspopup="dialog"
            aria-expanded={open === "settings"}
            aria-controls={open === "settings" ? settingsId : undefined}
            onClick={() => toggle("settings")}
            className={cn(FLOATING, round, "w-12 justify-center")}
          >
            <FloatingSurface held={open === "settings"} />
            <span className="relative grid size-5">
              <Swap away={open === "settings"} className="col-start-1 row-start-1 flex">
                <Sliders size={20} />
              </Swap>
              <Swap away={open !== "settings"} className="col-start-1 row-start-1 flex">
                <Close size={20} />
              </Swap>
            </span>
          </button>

          <AnimatePresence>
            {open === "settings" && (
              <BarMenu id={settingsId} label="Settings" side="right">
                <div
                  className="scroll-fade min-h-0 overflow-y-auto overscroll-contain"
                  style={{ maxHeight: MENU_MAX_H }}
                >
                  <MobileSettings className="p-4" />
                </div>
              </BarMenu>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

export default MobileNav;
