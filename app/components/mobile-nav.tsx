"use client";

import { inKeyboardScope } from "@/lib/keyboard-scope";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spring } from "@/registry/default/lib/springs";
import { surfaceClasses } from "@/registry/default/lib/surface-classes";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { useIcons } from "@/lib/icon-context";
import { useSidebar } from "@/components/flavored/sidebar";
import { SiteNav } from "@/app/components/sidebar";
import { useSiteCommandMenu } from "@/app/components/site-command-menu";
import { componentList, systemNavList } from "@/lib/docs/components";

// ---------------------------------------------------------------------------
// The site's navigation below the rail's breakpoint: a bar floating over the
// bottom of the page, in reach of the thumb. On the left, a pill names the
// page you are on; pressing it opens every page in a menu that grows out of
// the pill and scrolls inside its own height, search at its top. On the
// right, settings.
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

/** Both floating controls: the page's own surface, lifted, 48px tall. */
const FLOATING = cn(
  "pointer-events-auto flex h-12 shrink-0 items-center text-foreground outline-none",
  "focus-visible:ring-2 focus-visible:ring-ring",
  surfaceClasses(3, 5)
);

export function MobileNav() {
  const pathname = usePathname();
  const icons = useIcons();
  const shape = useShape();
  const reduceMotion = useReducedMotion() ?? false;
  const { setOpenMobile } = useSidebar();
  const { setOpen: setSearchOpen } = useSiteCommandMenu();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Picking a page closes the menu.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    // Open on the page you are on, not at the top of forty rows.
    scrollerRef.current
      ?.querySelector('[aria-current="page"], [data-active="true"]')
      ?.scrollIntoView({ block: "center" });
    const onKeyDown = (e: KeyboardEvent) => {
      // Keys typed in a preview belong to the component in it.
      if (inKeyboardScope(e.target)) return;
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const Chevrons = icons["chevrons-up-down"];
  const Search = icons.search;
  const Sliders = icons["sliders-horizontal"];
  // The pill and the settings button are round unless the site is set sharp.
  const round = shape.variant === "sharp" ? shape.button : "rounded-full";

  return (
    <>
      {/* A press anywhere else closes the menu, and goes no further. */}
      {open && (
        <div
          aria-hidden
          className="xl:hidden fixed inset-0 z-[calc(var(--z-sticky,30)+1)]"
          onClick={() => setOpen(false)}
        />
      )}
      <div
        className={cn(
          "xl:hidden pointer-events-none fixed inset-x-0 bottom-0 z-[calc(var(--z-sticky,30)+2)]",
          "flex items-end justify-between gap-3 px-3 pt-3",
          "pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        )}
      >
        <nav aria-label="Site" className="relative flex min-w-0">
          <button
            ref={triggerRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            aria-label={`${pageName(pathname)}, change page`}
            onClick={() => setOpen((v) => !v)}
            className={cn(FLOATING, round, "min-w-0 gap-2 pl-5 pr-3.5 text-site-body")}
            style={{ fontVariationSettings: fontWeights.semibold }}
          >
            <span className="truncate">{pageName(pathname)}</span>
            <Chevrons size={16} className="shrink-0 text-muted-foreground" />
          </button>

          <AnimatePresence>
            {open && (
              <motion.div
                id={menuId}
                role="dialog"
                aria-label="Pages"
                // Grows out of the pill's corner and covers it, the settings
                // button left clear beside it.
                className={cn(
                  "pointer-events-auto absolute bottom-0 left-0 flex origin-bottom-left flex-col overflow-hidden",
                  "w-[min(20rem,calc(100vw-5.25rem))] max-h-[min(34rem,calc(100svh-6rem))]",
                  shape.container,
                  surfaceClasses(3, 6)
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
                {/* Search sits above the pages: the row opens the command
                    menu, which finds pages, settings and actions. */}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setSearchOpen(true);
                  }}
                  className={cn(
                    "flex h-12 shrink-0 items-center gap-3 border-b border-border px-7 text-left",
                    "text-site-body text-muted-foreground outline-none",
                    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  )}
                >
                  <Search size={16} className="shrink-0" />
                  Search
                </button>
                <div className="scroll-divider flex min-h-0 flex-1 flex-col">
                  <div
                    ref={scrollerRef}
                    className="scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain py-1"
                  >
                    <SiteNav />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </nav>

        {/* The settings sheet ("Make them yours"), the rail's old home on a
            phone. */}
        <button
          type="button"
          aria-label="Settings"
          onClick={() => {
            setOpen(false);
            setOpenMobile(true);
          }}
          className={cn(FLOATING, round, "w-12 justify-center")}
        >
          <Sliders size={20} />
        </button>
      </div>
    </>
  );
}

export default MobileNav;
