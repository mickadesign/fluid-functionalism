"use client";

import { inKeyboardScope } from "@/lib/keyboard-scope";
import { CarouselDots } from "@/registry/default/carousel-dots";
import { Suspense, useState, useEffect, useLayoutEffect, useRef, useCallback, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { componentList } from "@/lib/docs/components";
import { useReleaseMarks } from "@/lib/changelog/marks";
import { previewMap } from "@/app/components/bento-previews";
import { demoPlaygroundMap as playgroundMap } from "@/lib/docs/playgrounds";
import { BentoCard } from "@/app/components/bento-card";
import { cn } from "@/lib/utils";
import { PlaygroundMenu } from "@/app/components/playground-menu";
import { PlaygroundOverlay } from "@/lib/docs/playground";
import { SettingsContent } from "@/app/components/right-panel";
import { Button } from "@/registry/radix/button";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { spring } from "@/lib/springs";
import { useIcon } from "@/lib/icon-context";
import { useSizeVariant } from "@/lib/size-context";
import { Tooltip, TooltipGroup, TooltipPortalContainer } from "@/registry/radix/tooltip";
import { ColorPickerPortalContainer } from "@/registry/default/color-picker";

const SETTINGS_SLUG = "settings";
const BASE_WIDTH = 680;
const BASE_HEIGHT = 420;

function SlidePreview({ slug }: { slug: string }) {
  const Preview = previewMap[slug];
  if (!Preview) return null;
  return <Preview />;
}

export default function DemoPage() {
  return (
    <Suspense fallback={null}>
      <DemoPageInner />
    </Suspense>
  );
}

function DemoPageInner() {
  const router = useRouter();
  // Square icon buttons follow the site-wide size step (see /docs/sizes).
  const iconSize =
    useSizeVariant() === "compact" ? ("icon-compact" as const) : ("icon" as const);
  const searchParams = useSearchParams();
  const { isNew } = useReleaseMarks();
  const cardRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  // Slides render at 1:1 by default — the size the component actually ships
  // at. Toggling this on scales the slide up to fill the card.
  const [scaleOn, setScaleOn] = useState(false);
  const [scaleEl, setScaleEl] = useState<HTMLDivElement | null>(null);
  const slideOrder = [
    "checkbox-group",
    "accordion",
    "radio-group",
    "slider",
    "ask-user-questions",
    "input-message",
    "sidebar",
    "button",
    "dropdown",
    "combobox",
    "calendar",
    "date-picker",
    "command-menu",
    "color-picker",
    "input-group",
    "switch",
    "table",
    "data-table",
    "card",
    "tabs",
    "thinking-indicator",
    "thinking-steps",
    "banner",
    "input-copy",
    "carousel-dots",
    "toolbar",
    "number-field",
    "autocomplete",
    "kbd",
    // Any component with a registered playground gets a slide automatically
    // (see lib/docs/playgrounds) — a playground on the doc page always shows
    // up here too, under the pen menu. Curate the position by naming the slug
    // above; anything unnamed lands at the end.
    ...Object.keys(playgroundMap),
    // "Make them yours" always closes the deck, after every component.
    "__settings__",
  ].filter((slug, i, all) => all.indexOf(slug) === i);

  const componentMap = new Map(componentList.map((c) => [c.slug, c]));

  const slides = slideOrder.map((slug) => {
    if (slug === "__settings__") {
      return { slug: SETTINGS_SLUG, name: "Make them yours", type: "settings" as const };
    }
    const c = componentMap.get(slug);
    // A slide needs either a static bento preview or a registered playground
    // (which brings its own state-driven preview + pen menu).
    if (!c || (!previewMap[c.slug] && !playgroundMap[c.slug])) return null;
    return { slug: c.slug, name: c.name, isNew: isNew(c.slug), type: "component" as const };
  }).filter((s): s is NonNullable<typeof s> => s != null);

  const paramSlug = searchParams.get("c");
  const paramIndex = slides.findIndex((s) => s.slug === paramSlug);
  const [currentIndex, setCurrentIndex] = useState(paramIndex >= 0 ? paramIndex : 0);

  useEffect(() => {
    if (paramIndex >= 0 && paramIndex !== currentIndex) {
      setCurrentIndex(paramIndex);
    }
  }, [paramIndex, currentIndex]);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= slides.length) return;
      setCurrentIndex(index);
      const slug = slides[index].slug;
      router.replace(`/demo?c=${slug}`, { scroll: false });
    },
    [slides, router]
  );

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const update = () => setScale(el.getBoundingClientRect().width / BASE_WIDTH);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Ref-based handler so held arrow keys keep advancing (closures over
  // currentIndex/goTo would re-bind every nav and lose key-repeat events).
  const goToRef = useRef(goTo);
  const currentIndexRef = useRef(currentIndex);
  useEffect(() => {
    goToRef.current = goTo;
    currentIndexRef.current = currentIndex;
  }, [goTo, currentIndex]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Keys typed in a preview belong to the component in it.
      if (inKeyboardScope(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

      const tag = (e.target as HTMLElement).tagName;
      const role = (e.target as HTMLElement).getAttribute("role");
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (e.target as HTMLElement).isContentEditable ||
        role === "slider" ||
        role === "tablist" ||
        role === "radiogroup" ||
        role === "listbox" ||
        role === "menu"
      ) return;

      const closest = (e.target as HTMLElement).closest(
        "[role=slider],[role=tablist],[role=radiogroup],[role=listbox],[role=menu],[role=menubar]"
      );
      if (closest) return;

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goToRef.current(currentIndexRef.current + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goToRef.current(currentIndexRef.current - 1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const current = slides[currentIndex];
  // Slides with a registered playground swap the static bento preview for the
  // playground-driven one and gain the pen menu (see lib/docs/playgrounds).
  const Playground =
    current && current.type === "component"
      ? playgroundMap[current.slug]
      : undefined;
  const ArrowRight = useIcon("arrow-right");
  const ScalingIcon = useIcon("scaling");
  const prevSlide = currentIndex > 0 ? slides[currentIndex - 1] : null;
  const nextSlide = currentIndex < slides.length - 1 ? slides[currentIndex + 1] : null;

  // The scaling stage, shared by every slide type. A plain helper (not a
  // component) so it inlines into the same tree on each render — a nested
  // component would be a new type every render and remount the slide.
  const stage = (
    children: ReactNode,
    maxWidth = 420,
    align: "center" | "top" = "center",
    fill = false
  ) => (
    <motion.div
      ref={setScaleEl}
      // Keys typed in the slide reach its component, not the site's shortcuts.
      data-keyboard-scope=""
      className={cn("w-full mx-auto flex justify-center relative", fill && "h-full")}
      // Springs between the two scales on toggle instead of snapping, and
      // chases the resize-driven scale closely enough to feel immediate.
      // initial={false} — a slide arrives already at its scale; without this
      // every mount plays a zoom-in from 1.
      initial={false}
      // A filling preview already takes the whole card: nothing to scale.
      animate={{ scale: scaleOn && !fill ? scale : 1 }}
      transition={spring.moderate}
      // Top-aligned, it scales from its top edge so it stays put up there.
      style={{
        transformOrigin: align === "top" ? "top center" : "center",
        maxWidth: fill ? "none" : maxWidth,
      }}
    >
      <TooltipPortalContainer value={scaleEl}>
        <ColorPickerPortalContainer value={scaleEl}>
          {children}
        </ColorPickerPortalContainer>
      </TooltipPortalContainer>
    </motion.div>
  );

  // Card footer controls: scaling toggle first, then the playground pen when
  // the slide has one.
  const cardActions = (playgroundMenu?: ReactNode) => (
    <div className="flex items-center gap-1">
      <Tooltip content={scaleOn ? "Actual size" : "Scale to fit"} side="top">
        <Button
          variant="ghost"
          size="icon-compact"
          aria-label={scaleOn ? "Show preview at actual size" : "Scale preview to fit the card"}
          aria-pressed={scaleOn}
          active={scaleOn}
          onClick={() => setScaleOn((v) => !v)}
        >
          <ScalingIcon />
        </Button>
      </Tooltip>
      {playgroundMenu}
    </div>
  );

  return (
    <div className="w-screen flex flex-col items-center px-6 md:px-12">
      <div className="w-full max-w-[1200px] pt-16 sm:pt-24 pb-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h1
              className="text-site-display text-foreground leading-none"
              style={{ fontVariationSettings: fontWeights.bold }}
            >
              Fluid Functionalism
            </h1>
            <p className="text-site-body text-muted-foreground">
              Refined UI components with satisfying hover.
            </p>
            <div className="flex items-center gap-2 mt-2">
              <Link href="/docs">
                <Button variant="primary" size="sm">Learn more</Button>
              </Link>
              <Link href="/compare">
                <Button variant="tertiary" size="sm">Compare</Button>
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {/* Prev and next share one gliding tooltip. */}
            <TooltipGroup>
              <Tooltip content={prevSlide ? prevSlide.name : "No previous"} shortcut={prevSlide ? "←" : undefined}>
                <Button
                  variant="ghost"
                  size={iconSize}
                  onClick={() => goTo(currentIndex - 1)}
                  disabled={!prevSlide}
                  aria-label="Previous slide"
                >
                  <ArrowRight className="rotate-180" />
                </Button>
              </Tooltip>
              <Tooltip content={nextSlide ? nextSlide.name : "No next"} shortcut={nextSlide ? "→" : undefined}>
                <Button
                  variant="ghost"
                  size={iconSize}
                  onClick={() => goTo(currentIndex + 1)}
                  disabled={!nextSlide}
                  aria-label="Next slide"
                >
                  <ArrowRight />
                </Button>
              </Tooltip>
            </TooltipGroup>
          </div>
        </div>
      </div>
      <div
        ref={cardRef}
        className="w-full max-w-[1200px]"
        style={{
          aspectRatio: `${BASE_WIDTH} / ${BASE_HEIGHT}`,
        }}
      >
        {current && (
          current.type === "settings" ? (
            <BentoCard
              key={current.slug}
              slug=""
              name={current.name}
              style={{ height: "100%" }}
              action={cardActions()}
            >
              {stage(<SettingsContent />)}
            </BentoCard>
          ) : Playground ? (
            <Playground key={current.slug}>
              {({ demoPreview, demoMaxWidth, demoAlign, demoFill, controls, overlay }) => (
                <BentoCard
                  slug={current.slug}
                  name={current.name}
                  isNew={"isNew" in current ? current.isNew : undefined}
                  style={{ height: "100%" }}
                  // Anchors the playground overlay to the preview area,
                  // above the footer and outside the stage's scaling.
                  previewClassName={cn(
                    "relative",
                    demoAlign === "top" && "items-start",
                    demoFill && "items-stretch p-0"
                  )}
                  action={cardActions(
                    <PlaygroundMenu label={`Customize ${current.name}`}>
                      {controls}
                    </PlaygroundMenu>
                  )}
                >
                  {stage(demoPreview, demoMaxWidth, demoAlign, demoFill)}
                  <PlaygroundOverlay>{overlay}</PlaygroundOverlay>
                </BentoCard>
              )}
            </Playground>
          ) : (
            <BentoCard
              key={current.slug}
              slug={current.slug}
              name={current.name}
              isNew={"isNew" in current ? current.isNew : undefined}
              style={{ height: "100%" }}
              action={cardActions()}
            >
              {stage(<SlidePreview slug={current.slug} />)}
            </BentoCard>
          )
        )}
      </div>

      {/* Progress indicator */}
      <CarouselDots
        count={slides.length}
        value={currentIndex}
        onValueChange={goTo}
        getLabel={(i) => `Go to ${slides[i].name}`}
        className="mt-10 mb-12"
      />
    </div>
  );
}
