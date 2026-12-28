"use client";

import Link from "next/link";
import { type ReactNode, type CSSProperties, createContext } from "react";
import { motion } from "motion/react";
import { cn } from "@/registry/default/lib/utils";
import { useShape } from "@/lib/shape-context";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { spring } from "@/lib/springs";
import { Badge } from "@/registry/default/badge";

/** True inside a home Showcase tile (a 300px grid row). Previews that
 *  also serve the full /demo stage and the /compare pairs read it to trim
 *  themselves for the tile alone. */
export const BentoTileContext = createContext(false);

interface BentoCardProps {
  slug: string;
  name: string;
  isNew?: boolean;
  /** Overrides the stage's padding for a preview that needs a taller window.
   *  Rows are pinned at 300px (`grid-auto-rows`), so a preview can only be
   *  shown more fully by spending less of that height on padding. */
  previewClassName?: string;
  /** FLIP-animate the card when the surrounding grid re-slots it (used by the
   *  home bento grid when its column count changes). The card box tweens with
   *  a spring while the preview area and footer label ride as
   *  `layout="position"` nodes — framer scale-corrects nested layout nodes,
   *  so the content stays crisp instead of stretching with the box. */
  animateLayout?: boolean;
  /** Optional control pinned to the preview area's bottom-right corner —
   *  the /demo page puts the playground pen menu here. Rendered outside the
   *  (possibly scaled) preview content so it keeps its natural size. */
  action?: ReactNode;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function BentoCard({ slug, name, isNew, animateLayout = false, action, className: extraClassName, previewClassName, style, children }: BentoCardProps) {
  // Sharp squares the card and its footer; rounded and pill keep 12px.
  const sharp = useShape().variant === "sharp";
  // No click-to-focus wiring here. Previously a mousedown on empty space
  // inside the card routed focus to the preview's first interactive element
  // (so the user could keyboard-drive the demo afterwards). In practice it
  // caused unintended visual focus state on the first item — the
  // checked-state on radios, the selected tab on Tabs, the open
  // accordion section, etc. — making cards look "primed" the moment a user
  // clicked anywhere in them. Now clicking only focuses what the user
  // actually clicked; Tab still routes into the card naturally.
  const footerLabel = (
    <motion.div
      layout={animateLayout ? "position" : false}
      transition={spring.moderate}
      className="flex items-center gap-2"
    >
      <span
        className={cn(
          "text-site-body text-muted-foreground transition-colors duration-80",
          slug && "group-hover/link:text-foreground"
        )}
        style={{ fontVariationSettings: fontWeights.normal }}
      >
        {name}
      </span>
      {isNew && (
        <Badge variant="dot" color="accent" size="sm">
          New
        </Badge>
      )}
    </motion.div>
  );

  return (
    <motion.div
      layout={animateLayout}
      transition={spring.moderate}
      className={cn(
        // No unnamed `group` here — many of the components rendered inside
        // (Button, Select, InputCopy, …) use Tailwind's unnamed `group-hover:`
        // for their own hover styling. Tailwind's `.group-hover:` matches the
        // nearest *any* `.group` ancestor, so an unnamed group on the card
        // would fire every inner button's hover state at once whenever the
        // card itself was hovered. The footer link below uses a NAMED
        // `group/link`, which is properly scoped.
        // overflow-clip, not -hidden: hidden makes the card a scroll
        // container, which would capture the view() timeline of the
        // reveal-scroll content inside it on the Showcase.
        "relative flex flex-col border overflow-clip outline-none transition-[box-shadow,border-color] duration-80 bento-card-border",
        sharp ? "rounded-[1px]" : "rounded-xl",
        extraClassName,
      )}
      style={style}
    >
      <motion.div
        layout={animateLayout ? "position" : false}
        transition={spring.moderate}
        // Keys typed in the tile reach its component, not the site's shortcuts.
        data-keyboard-scope=""
        className={cn(
          "flex-1 min-h-0 flex items-center justify-center px-6 py-16",
          previewClassName
        )}
      >
        {children}
      </motion.div>

      {/* Footer row: the name (a link to the docs when `slug` is set) on the
          left, the optional action pinned to the right.

          The link spans the FULL row so its hover fill runs the whole footer
          edge-to-edge; the action is layered on top of it, absolutely
          positioned, rather than sitting beside it as a flex sibling. It has to
          stay outside the anchor — a button nested in an anchor is invalid
          markup, and a click on the pen must not navigate — so overlaying is
          what buys the link its full width. */}
      <div className="relative shrink-0 border-t border-border/40">
        {slug ? (
          <Link
            href={`/docs/${slug}`}
            aria-label={`View ${name} documentation`}
            className={cn("group/link flex items-center gap-2 px-4 py-3 transition-colors duration-80 hover:bg-hover outline-none focus-visible:shadow-[inset_0_0_0_1px_var(--focus-ring,#6B97FF)]", sharp ? "rounded-b-[1px]" : "rounded-b-xl")}
          >
            {footerLabel}
          </Link>
        ) : (
          <div className="flex items-center gap-2 px-4 py-3">{footerLabel}</div>
        )}
        {action && (
          <div className="absolute inset-y-0 right-2 z-10 flex items-center">
            {action}
          </div>
        )}
      </div>
    </motion.div>
  );
}
