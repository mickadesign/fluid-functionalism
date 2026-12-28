"use client";

import {
  createElement,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useContext,
  createContext,
  forwardRef,
  type ReactNode,
  type HTMLAttributes,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import { Collapsible } from "@base-ui/react/collapsible";

// SSR-safe layout effect (client components still server-render in Next).
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import { cn } from "@/lib/utils";
import { useIcons } from "@/lib/icon-context";
import type { IconName } from "@/lib/icon-context";
import { spring } from "@/lib/springs";
import { omit } from "@/lib/omit";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { SizeProvider, useSize, typeClass, type SizeVariant } from "@/lib/size-context";
import { Badge } from "@/registry/default/badge";
import type { BadgeColor } from "@/registry/default/badge";

// ─── Shared collapsible parts ───────────────────────────────────────────────
//
// ThinkingSteps and ThinkingStepDetails are both single collapsible sections,
// built directly on Base UI's Collapsible (Root/Trigger/Panel) with the
// library's Motion springs layered on top.

/** Open state of the nearest ThinkingSteps root, for the header trigger/panel. */
const ThinkingStepsOpenContext = createContext(false);
/** Whether the nearest ThinkingSteps root is still running: its header shimmers. */
const ThinkingStepsRunningContext = createContext(false);

interface TriggerRowProps extends HTMLAttributes<HTMLButtonElement> {
  open: boolean;
  /** Shimmer the label: the work behind this row is still going. */
  running?: boolean;
  /** Muted text after the label: a duration, a count. */
  meta?: ReactNode;
  children: ReactNode;
}

/**
 * Trigger row: hover background, dual-layer variable-weight label, and a
 * chevron that rotates from right (closed) to down (open). Mirrors the
 * library's accordion trigger styling.
 */
const TriggerRow = forwardRef<HTMLButtonElement, TriggerRowProps>(
  ({ open, running = false, meta, children, className, ...props }, ref) => {
    const icons = useIcons();
    const ChevronRight = icons["chevron-right"];
    const shape = useShape();
    const sizeClasses = useSize();
    const [isHovered, setIsHovered] = useState(false);
    const highlighted = open || isHovered;

    return (
      <div
        className="relative w-fit"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <AnimatePresence>
          {isHovered && (
            <motion.div
              className={`absolute inset-0 ${shape.bg} bg-hover pointer-events-none`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: spring.fast.exit }}
              transition={{ duration: 0.08 }}
            />
          )}
        </AnimatePresence>
        <Collapsible.Trigger
          ref={ref}
          className={cn(
            `relative z-10 flex items-center gap-2.5 ${shape.item} ${sizeClasses.px} ${
              sizeClasses.variant === "compact" ? "py-1.5" : "py-2"
            } cursor-pointer outline-none select-none`,
            "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] focus-visible:ring-offset-0",
            className
          )}
          {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        >
          {/* Label with dual-layer text (invisible bold layer reserves width) */}
          <span className={cn("inline-grid text-left", sizeClasses.text)}>
            <span
              className="col-start-1 row-start-1 invisible"
              style={{ fontVariationSettings: fontWeights.semibold }}
              aria-hidden="true"
            >
              {children}
            </span>
            <span
              className={cn(
                "col-start-1 row-start-1 transition-[color,font-variation-settings] duration-80",
                highlighted ? "text-foreground" : "text-muted-foreground",
                running && "shimmer-text"
              )}
              style={{
                fontVariationSettings: open
                  ? fontWeights.semibold
                  : fontWeights.normal,
              }}
            >
              {children}
            </span>
          </span>

          {meta != null && (
            <span
              className={cn(
                "shrink-0 tabular-nums text-muted-foreground",
                sizeClasses.text
              )}
            >
              {meta}
            </span>
          )}

          {/* Chevron — right when collapsed, rotates 90° down when expanded */}
          <motion.span
            className="shrink-0 inline-flex items-center justify-center"
            animate={{ rotate: open ? 90 : 0 }}
            transition={spring.fast}
          >
            <ChevronRight
              size={sizeClasses.icon}
              strokeWidth={highlighted ? 2 : 1.5}
              className={cn(
                "transition-[color,stroke-width] duration-80",
                highlighted ? "text-foreground" : "text-muted-foreground"
              )}
            />
          </motion.span>
        </Collapsible.Trigger>
      </div>
    );
  }
);
TriggerRow.displayName = "ThinkingStepsTriggerRow";

interface CollapsePanelProps {
  open: boolean;
  children: ReactNode;
}

/**
 * Collapsible panel with a Motion height + spring animation.
 *
 * Base UI's Panel would apply `hidden` the moment a controlled collapsible
 * closes (it can't observe the JS-driven exit animation), which is
 * `display: none` and would freeze the exit mid-flight. So we render through
 * `keepMounted` + `render`, strip Base UI's premature `hidden`, and only
 * apply the attribute ourselves once the framer exit has actually completed.
 * The persistent panel element keeps the trigger ↔ panel ARIA contract
 * intact (the trigger's `aria-controls` id lives on it).
 */
function CollapsePanel({ open, children }: CollapsePanelProps) {
  const compactStep = useSize().variant === "compact";
  // The open height is animated to a self-measured LAYOUT pixel value, not
  // `height: "auto"`: framer resolves an "auto" target by measuring the
  // element's *visual* (transformed) size, so under a scaled ancestor
  // (e.g. /demo's 1.7x card) the animation overshoots to scale× the real
  // height and snaps back when the final "auto" lands. offsetHeight and
  // ResizeObserver are transform-immune. Same setup as the accordions.
  const innerRef = useRef<HTMLDivElement | null>(null);
  const roRef = useRef<ResizeObserver | null>(null);
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  // Panels open at mount render `initial: "auto"` and receive their first
  // pixel target a commit later; that hand-off must SNAP (duration 0), not
  // spring. Panels that open later spring normally.
  const [needsSnap, setNeedsSnap] = useState(open);

  const measureRef = useCallback((el: HTMLDivElement | null) => {
    roRef.current?.disconnect();
    roRef.current = null;
    innerRef.current = el;
    if (!el) return;
    if (el.offsetHeight > 0) setContentHeight(el.offsetHeight);
    const ro = new ResizeObserver(() => {
      // Ignore the 0 that fires while the panel is display:none.
      if (el.offsetHeight > 0) setContentHeight(el.offsetHeight);
    });
    ro.observe(el);
    roRef.current = ro;
  }, []);

  // Re-measure synchronously (pre-paint) when opening, so the spring's
  // target is the fresh layout height from its first frame.
  useIsoLayoutEffect(() => {
    if (open && innerRef.current && innerRef.current.offsetHeight > 0) {
      setContentHeight(innerRef.current.offsetHeight);
    }
  }, [open]);

  // Cleared a frame after the first measured height commits: the hand-off
  // render keeps the snap, and height changes after it spring.
  useEffect(() => {
    if (!needsSnap || contentHeight === null) return;
    const frame = requestAnimationFrame(() => setNeedsSnap(false));
    return () => cancelAnimationFrame(frame);
  }, [needsSnap, contentHeight]);

  const [exitComplete, setExitComplete] = useState(!open);
  if (open && exitComplete) {
    // Reset during render so the panel is un-hidden before the opening
    // animation's first paint.
    setExitComplete(false);
  }

  return (
    <Collapsible.Panel
      keepMounted
      render={(panelProps) => {
        const restPanel = omit(
          panelProps as React.HTMLAttributes<HTMLDivElement>,
          [
            // Applied too early for our exit animation (see above); we
            // control the attribute ourselves.
            "hidden",
            // Only carries the --collapsible-panel-height/width vars, which
            // stay 'auto' since Base UI never measures JS-driven animations.
            "style",
          ]
        );
        return (
          <div {...restPanel} hidden={!open && exitComplete}>
            <motion.div
              className="overflow-hidden"
              initial={{ height: open ? "auto" : 0 }}
              animate={{ height: open ? contentHeight ?? 0 : 0 }}
              // bounce: 0 — pure height looks better without overshoot.
              transition={
                needsSnap
                  ? { duration: 0 }
                  : { ...spring.moderate, bounce: 0 }
              }
              onAnimationComplete={() => {
                if (!open) setExitComplete(true);
              }}
            >
              <div
                ref={measureRef}
                className={cn(
                  "px-3 pb-3 pt-1 text-muted-foreground",
                  typeClass("body", compactStep ? "compact" : "default")
                )}
              >
                {children}
              </div>
            </motion.div>
          </div>
        );
      }}
    />
  );
}

// ─── ThinkingSteps (root) ───────────────────────────────────────────────────

interface ThinkingStepsProps extends HTMLAttributes<HTMLDivElement> {
  /** Step on the size ladder. Wins over the surrounding SizeProvider and
   *  propagates to every row inside. */
  size?: SizeVariant;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The work is still going. The header shimmers, and the list is open
   *  while it runs and closes when it ends, until the reader opens or closes
   *  it by hand: their choice then holds. Leave undefined for a list that
   *  only follows `defaultOpen`. */
  running?: boolean;
  children: ReactNode;
}

const ThinkingSteps = forwardRef<HTMLDivElement, ThinkingStepsProps>(
  ({ size, defaultOpen = true, open, onOpenChange, running, children, className, ...props }, ref) => {
    // Always drive Base UI as controlled so the header/panel can read the
    // open state (chevron rotation, framer enter/exit) from context.
    // The reader's own toggle, null until they make one. It wins over
    // `running`, which wins over `defaultOpen`: decided on every render, so
    // a `running` that only becomes defined later is still followed.
    const [internalOpen, setInternalOpen] = useState<boolean | null>(null);
    const isOpen = open ?? internalOpen ?? running ?? defaultOpen;

    const root = (
      <Collapsible.Root
        ref={ref}
        open={isOpen}
        onOpenChange={(next: boolean) => {
          if (open === undefined) setInternalOpen(next);
          onOpenChange?.(next);
        }}
        className={cn("w-80 max-w-full", className)}
        {...props}
      >
        <ThinkingStepsOpenContext.Provider value={isOpen}>
          <ThinkingStepsRunningContext.Provider value={running ?? false}>
            {children}
          </ThinkingStepsRunningContext.Provider>
        </ThinkingStepsOpenContext.Provider>
      </Collapsible.Root>
    );

    // A size prop pins every row inside to one ladder step.
    return size ? <SizeProvider size={size}>{root}</SizeProvider> : root;
  }
);
ThinkingSteps.displayName = "ThinkingSteps";

// ─── ThinkingStepsHeader ────────────────────────────────────────────────────

interface ThinkingStepsHeaderProps extends HTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
  /** Muted text after the label: how long it took, how many steps. */
  meta?: ReactNode;
}

const ThinkingStepsHeader = forwardRef<
  HTMLButtonElement,
  ThinkingStepsHeaderProps
>(({ children = "Thinking", meta, className, ...props }, ref) => {
  const isOpen = useContext(ThinkingStepsOpenContext);
  const running = useContext(ThinkingStepsRunningContext);
  return (
    <TriggerRow
      ref={ref}
      open={isOpen}
      running={running}
      meta={meta}
      className={className}
      {...props}
    >
      {children}
    </TriggerRow>
  );
});
ThinkingStepsHeader.displayName = "ThinkingStepsHeader";

// ─── ThinkingStepsContent ───────────────────────────────────────────────────

interface ThinkingStepsContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

const ThinkingStepsContent = forwardRef<
  HTMLDivElement,
  ThinkingStepsContentProps
>(({ children, className, ...props }, ref) => {
  const isOpen = useContext(ThinkingStepsOpenContext);
  return (
    <CollapsePanel open={isOpen}>
      <div
        ref={ref}
        className={cn("flex flex-col", className)}
        {...props}
      >
        {children}
      </div>
    </CollapsePanel>
  );
});
ThinkingStepsContent.displayName = "ThinkingStepsContent";

// ─── ThinkingStep ───────────────────────────────────────────────────────────

type StepStatus = "complete" | "active" | "pending" | "upcoming" | "error";

interface ThinkingStepProps {
  icon?: IconName;
  showIcon?: boolean;
  label: string;
  description?: string;
  /** Muted text after the label: a duration, a count, a diff stat. */
  meta?: ReactNode;
  /** Turns the label into a link that opens in a new tab. Only `http(s)://`
   *  addresses and paths starting with `/` are linked; any other value
   *  renders the plain label. */
  href?: string;
  status?: StepStatus;
  delay?: number;
  isLast?: boolean;
  children?: ReactNode;
  className?: string;
}

/** Measured layout height for a step's opening animation. `height: "auto"`
 *  is resolved by framer from the element's *visual* (transformed) size, so
 *  under a scaled ancestor (the /demo card) every step springs out to scale x
 *  its real height and snaps back when "auto" lands — the whole list visibly
 *  overshoots as it builds. offsetHeight and ResizeObserver are
 *  transform-immune. Same setup as CollapsePanel above. */
function useStepHeight() {
  const roRef = useRef<ResizeObserver | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    roRef.current?.disconnect();
    roRef.current = null;
    if (!el) return;
    const sync = () => {
      if (el.offsetHeight > 0) setHeight(el.offsetHeight);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    roRef.current = ro;
  }, []);
  return [ref, height] as const;
}

function ThinkingStep({
  icon = "dot",
  showIcon = true,
  label,
  description,
  meta,
  href,
  status = "complete",
  delay = 0.08,
  isLast = false,
  children,
  className,
}: ThinkingStepProps) {
    const icons = useIcons();
    const Icon = icons[icon];
    const shape = useShape();
    const sizeClasses = useSize();
    const [stepRef, stepHeight] = useStepHeight();

    if (status === "pending") return null;

    const isActive = status === "active";
    // A link target often comes from a model or a tool. Only web addresses
    // and site paths become links; anything else (`javascript:`, `data:`)
    // renders as the plain label.
    const safeHref =
      href && /^(https?:\/\/|\/(?!\/))/i.test(href) ? href : undefined;
    const isError = status === "error";
    // Planned, not started: shown, but quiet.
    const isUpcoming = status === "upcoming";
    const labelClass = cn(
      sizeClasses.type.body,
      isError
        ? "text-destructive"
        : isUpcoming
          ? "text-muted-foreground"
          : "text-foreground",
      isActive && "shimmer-text"
    );
    const labelStyle = {
      fontVariationSettings: isUpcoming
        ? fontWeights.normal
        : fontWeights.semibold,
    };

    return (
      /* Outer: animates height to create space smoothly */
      <motion.div
        className={cn("relative z-10 overflow-hidden", className)}
        initial={{ height: 0 }}
        animate={{ height: stepHeight ?? 0 }}
        transition={spring.slow}
      >
        {/* Inner: fades content in after space starts opening — and is the
            element measured for the height above. */}
        <motion.div
          ref={stepRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.24, delay, ease: "easeOut" }}
        >
          {/* Content row — this is the fluid hover target */}
          <div className={cn("flex gap-2.5 px-2 py-1.5", shape.item)}>
            {/* Icon column with continuous connector line */}
            <div className="flex flex-col items-center shrink-0 w-[14px]">
              <div className="pt-0.5">
                {showIcon ? (
                  <Icon
                    size={sizeClasses.variant === "compact" ? 12 : 14}
                    strokeWidth={1.5}
                    className={cn(
                      isError
                        ? "text-destructive"
                        : isUpcoming
                          ? "text-muted-foreground opacity-60"
                          : "text-muted-foreground"
                    )}
                  />
                ) : (
                  <div className="w-[14px] h-[14px] flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60" />
                  </div>
                )}
              </div>
              {/* Line stretches from icon to bottom of this step */}
              {!isLast && (
                <div className="flex-1 w-px bg-border/60 mt-1" />
              )}
            </div>

            {/* Text content */}
            <div className="flex-1 flex flex-col gap-1 min-w-0">
              <span className="flex items-baseline gap-2">
                {safeHref ? (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      labelClass,
                      "min-w-0 rounded-sm underline-offset-2 outline-none hover:underline",
                      "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
                    )}
                    style={labelStyle}
                  >
                    {label}
                    {isActive && "…"}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <span className={cn(labelClass, "min-w-0")} style={labelStyle}>
                    {label}
                    {isActive && "…"}
                  </span>
                )}
                {meta != null && (
                  <span
                    className={cn(
                      sizeClasses.type.body,
                      "shrink-0 tabular-nums text-muted-foreground"
                    )}
                  >
                    {meta}
                  </span>
                )}
              </span>
              {description && (
                <span className={cn(sizeClasses.type.body, "text-muted-foreground")}>
                  {description}
                </span>
              )}
              {children}
            </div>
          </div>
        </motion.div>
      </motion.div>
    );
}

// ─── ThinkingStepDetails (nested collapsible) ───────────────────────────────

interface ThinkingStepDetailsProps {
  summary: string;
  details?: string[];
  defaultOpen?: boolean;
  children?: ReactNode;
  className?: string;
}

function ThinkingStepDetails({
  summary,
  details,
  defaultOpen = false,
  children,
  className,
}: ThinkingStepDetailsProps) {
  const compactStep = useSize().variant === "compact";
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible.Root
      open={open}
      onOpenChange={setOpen}
      className={cn("mt-1 -ml-3", className)}
    >
      <TriggerRow open={open} className="py-1 px-3 gap-1.5">
        {summary}
      </TriggerRow>
      <CollapsePanel open={open}>
        <div className="flex flex-col gap-0.5 pt-0.5">
          {details?.map((item, i) => (
            <span
              key={i}
              className={cn(
                "text-muted-foreground",
                typeClass("caption", compactStep ? "compact" : "default")
              )}
            >
              {item}
            </span>
          ))}
          {children}
        </div>
      </CollapsePanel>
    </Collapsible.Root>
  );
}

// ─── ThinkingStepSources ────────────────────────────────────────────────────

interface ThinkingStepSourcesProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

const ThinkingStepSources = forwardRef<HTMLDivElement, ThinkingStepSourcesProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn("flex flex-wrap gap-1.5 mt-1", className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);
ThinkingStepSources.displayName = "ThinkingStepSources";

// ─── ThinkingStepSource ─────────────────────────────────────────────────────

interface ThinkingStepSourceProps {
  color?: BadgeColor;
  delay?: number;
  children: ReactNode;
  className?: string;
}

function ThinkingStepSource({ color = "gray", delay = 0, children, className }: ThinkingStepSourceProps) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.85, filter: "blur(4px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      transition={{
        ...spring.moderate,
        delay,
        filter: { duration: 0.12, delay },
      }}
    >
      <Badge variant="solid" size="sm" color={color} className={className}>
        {children}
      </Badge>
    </motion.span>
  );
}
ThinkingStepSource.displayName = "ThinkingStepSource";

// ─── ThinkingStepImage ──────────────────────────────────────────────────────

interface ThinkingStepImageProps {
  src: string;
  alt?: string;
  caption?: string;
  delay?: number;
  className?: string;
}

function ThinkingStepImage({ src, alt = "", caption, delay = 0, className }: ThinkingStepImageProps) {
  const shape = useShape();
  // The caption role of the type scale — see /docs/sizes.
  const compact = useSize().variant === "compact";
  return (
    <motion.div
      className={cn("mt-1.5", className)}
      initial={{ opacity: 0, filter: "blur(4px)" }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      transition={{
        opacity: { duration: 0.2, delay, ease: "easeOut" },
        filter: { duration: 0.15, delay },
      }}
    >
      {/* Screenshots often end in white; an inset neutral hairline keeps the
          edge visible without changing the measured image or panel height.
          createElement, not <img>: Next.js's lint asks for next/image there,
          which needs every host configured and only exists in Next.js. */}
      {createElement("img", {
        src,
        alt,
        className: cn(
          "w-full max-w-[200px] object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10",
          shape.container
        ),
      })}
      {caption && (
        <span
          className={cn(
            typeClass("caption", compact ? "compact" : "default"),
            "text-muted-foreground mt-1 block"
          )}
        >
          {caption}
        </span>
      )}
    </motion.div>
  );
}
ThinkingStepImage.displayName = "ThinkingStepImage";

// ─── Exports ────────────────────────────────────────────────────────────────

export {
  ThinkingSteps,
  ThinkingStepsHeader,
  ThinkingStepsContent,
  ThinkingStep,
  ThinkingStepDetails,
  ThinkingStepSources,
  ThinkingStepSource,
  ThinkingStepImage,
};

export type {
  ThinkingStepsProps,
  ThinkingStepsHeaderProps,
  ThinkingStepsContentProps,
  ThinkingStepProps,
  ThinkingStepDetailsProps,
  ThinkingStepSourcesProps,
  ThinkingStepSourceProps,
  ThinkingStepImageProps,
  StepStatus,
};
