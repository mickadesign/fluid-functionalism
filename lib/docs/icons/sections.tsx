"use client";

// ---------------------------------------------------------------------------
// The Icons page's sections: the Fluid icons at work in real components,
// tile by tile. One source for two pages: /docs/icons draws them with the
// free icons (icons-fluid plus icons-fluid-docs), and
// icons.fluidfunctionalism.com imports this file and draws them with the
// full set, adding its own sections in the slots IconsSections leaves.
//
// Tiles draw whatever the surrounding IconProvider holds and follow the
// Radius setting: the tiles' corners, the keyline guides and, through the
// icons themselves, the icons' corners.
// ---------------------------------------------------------------------------

import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useFluidHover } from "@/registry/default/hooks/use-fluid-hover";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { typeClass } from "@/lib/type-scale";
import { spring } from "@/lib/springs";
import { useSizeVariant } from "@/lib/size-context";
import { useIcons, type IconComponent, type IconName } from "@/lib/icon-context";
import { Dropdown, DropdownSeparator } from "@/components/flavored/dropdown";
import { MenuItem } from "@/registry/default/menu-item";
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupAction,
  SidebarGroupActions,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarHeader,
  SidebarInset,
} from "@/components/flavored/sidebar";
import { useCardArt } from "@/lib/docs/playgrounds/card";
import { Button } from "@/registry/radix/button";
import { Tooltip, TooltipGroup } from "@/registry/radix/tooltip";
import { surfaceClasses } from "@/lib/surface-classes";
import { Switch } from "@/components/flavored/switch";
import { Slider } from "@/registry/radix/slider";
import { InputField, InputGroup } from "@/registry/default/input-group";
import { Card, CardGroup, CardHeader, CardMedia, CardTitle } from "@/registry/default/card";
import { readOutline, type Outline, type Pt } from "@/lib/docs/icons/path-inspect";
import { ShapeProvider, shapeMap, useShape, useShapeContext, type ShapeVariant } from "@/lib/shape-context";

/** The keyshape guides' corner radius in each Radius: a frame's radius (3)
 *  scaled like the icons' corners (0, 1, 1.5), so a framed icon sits exactly
 *  on its guide. */
export const GUIDE_RADIUS: Record<ShapeVariant, number> = { sharp: 0, rounded: 3, pill: 4.5 };

/** The stroke a page draws its icons at, when it scales them (1.5 by
 *  default): the weights tile undoes it to show each stroke as is. */
const PageStrokeContext = createContext(1.5);
export const PageStrokeProvider = PageStrokeContext.Provider;
export const usePageStroke = () => useContext(PageStrokeContext);
/** Sets the page's stroke, when the page lets the tiles set it. */
const SetPageStrokeContext = createContext<((stroke: number) => void) | null>(null);
/** The stroke and its text weights, held back for the weights section alone
 *  (StrokeWeight's `scope="section"`); WeightScope applies them there. */
const ScopedStrokeContext = createContext<{ stroke: number; vars: React.CSSProperties } | null>(null);

/** An icon drawn at the page's stroke: whatever strokeWidth a component asks
 *  for, scaled by the page's stroke over the 1.5 rest stroke. Stable, so a
 *  stroke change redraws icons without remounting them. */
export function withPageStroke(Icon: IconComponent): IconComponent {
  return function PageStrokeIcon({ strokeWidth = 1.5, ...props }) {
    return <Icon {...props} strokeWidth={(strokeWidth * usePageStroke()) / 1.5} />;
  };
}

// The text's three weights (fontWeights: 400, 550, 700), set inline on each
// element, re-pointed at variables so they follow the icons' stroke. Both
// quote styles: server HTML keeps 'wght', the browser rewrites an inline
// style it updates to "wght". The weight's own transition sits in the base
// layer, under Tailwind's utilities, so any element with a transition class
// of its own keeps it. `.weight-fixed` opts an element out.
const STROKE_WEIGHT_CSS = `
.stroke-weight { font-variation-settings: 'wght' var(--w-normal), 'opsz' 14; }
@layer base { :where(.stroke-weight, .stroke-weight *) { transition: font-variation-settings 180ms ease-out; } }
:is(.stroke-weight [style*="'wght' 400"], .stroke-weight [style*='"wght" 400']):not(.weight-fixed) { font-variation-settings: 'wght' var(--w-normal), 'opsz' 14 !important; }
:is(.stroke-weight [style*="'wght' 550"], .stroke-weight [style*='"wght" 550']):not(.weight-fixed) { font-variation-settings: 'wght' var(--w-semibold), 'opsz' 18 !important; }
:is(.stroke-weight [style*="'wght' 700"], .stroke-weight [style*='"wght" 700']):not(.weight-fixed) { font-variation-settings: 'wght' var(--w-bold), 'opsz' 25 !important; }
`;

/** A text weight at `stroke`. Body text (`base` 400, `share` 1) takes the
 *  weight that matches the stroke by eye: a quarter of stroke per 50 of
 *  weight, 250 at 1 to 450 at 2, so 1.5 pairs with 350 and 1.75 with the
 *  site's own 400. It runs just above the stem of Inter's capital I, which
 *  is as thick as these strokes at 217 / 271 / 324 / 378 / 438. Heavier
 *  tokens move by a `share` of the same step, since their stems grow more
 *  slowly per unit of weight. */
function strokeWeight(stroke: number, base: number, share: number) {
  return base + (stroke - 1.75) * 200 * share;
}

/** Body and heading weights that follow the icons' stroke, so type and icons
 *  thicken together: 1.75 keeps the site's 400 / 550 / 700, 1.5 is 350 / 513
 *  / 675, 1 is 250 / 438 / 625 and 2 is 450 / 588 / 725.
 *  `onStrokeChange` lets the weights tile's sliders set it. `scope` is how
 *  far the stroke reaches: the whole page, or only the weights section, so
 *  its sliders demonstrate the idea without redrawing every other tile. */
export function StrokeWeight({
  stroke,
  onStrokeChange,
  scope = "page",
  children,
}: {
  stroke: number;
  onStrokeChange?: (stroke: number) => void;
  scope?: "page" | "section";
  children: ReactNode;
}) {
  const vars = {
    "--w-normal": strokeWeight(stroke, 400, 1),
    "--w-semibold": strokeWeight(stroke, 550, 0.75),
    "--w-bold": strokeWeight(stroke, 700, 0.5),
  } as React.CSSProperties;
  if (scope === "section") {
    return (
      <SetPageStrokeContext.Provider value={onStrokeChange ?? null}>
        <ScopedStrokeContext.Provider value={{ stroke, vars }}>
          <style>{STROKE_WEIGHT_CSS}</style>
          {children}
        </ScopedStrokeContext.Provider>
      </SetPageStrokeContext.Provider>
    );
  }
  return (
    <PageStrokeProvider value={stroke}>
      <SetPageStrokeContext.Provider value={onStrokeChange ?? null}>
        <div className="stroke-weight" style={vars}>
          <style>{STROKE_WEIGHT_CSS}</style>
          {children}
        </div>
      </SetPageStrokeContext.Provider>
    </PageStrokeProvider>
  );
}

/** The weights section's tiles: where a section-scoped stroke applies. Its
 *  wrapper has no box of its own, so the tiles stay in the page's grid. */
function WeightScope({ children }: { children: ReactNode }) {
  const scoped = useContext(ScopedStrokeContext);
  if (!scoped) return <>{children}</>;
  return (
    <PageStrokeProvider value={scoped.stroke}>
      <div className="stroke-weight contents" style={scoped.vars}>
        {children}
      </div>
    </PageStrokeProvider>
  );
}

// Tile corners follow the site's Radius setting (the right panel, or R), and
// so do the frames drawn inside them. Rounded keeps the tiles' own 16px.
const TILE_RADIUS: Record<ShapeVariant, number> = { pill: 32, rounded: 16, sharp: 1 };
const WINDOW_RADIUS: Record<ShapeVariant, number> = { pill: 28, rounded: 22, sharp: 1 };
const BUBBLE_RADIUS: Record<ShapeVariant, number> = { pill: 20, rounded: 16, sharp: 1 };

export function useTileRadius() {
  const shape = useShape();
  return {
    tile: { borderRadius: TILE_RADIUS[shape.variant] },
    window: { borderRadius: WINDOW_RADIUS[shape.variant] },
    bubble: { borderRadius: BUBBLE_RADIUS[shape.variant] },
    // Panels inside a tile use the components' container radius, as the real
    // InputMessage and Dropdown do.
    panel: { borderRadius: shape.containerRadius },
  };
}

// Film grain laid over the backdrops, so the flat mesh reads as a photo.
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

// The card banner's accent mesh (see useCardArt), stretched to the tile so
// all four blobs stay in frame and follow the visitor's accent.
export function useAccentArt() {
  const { banner } = useCardArt();
  return `url("${banner}") center / 100% 100% no-repeat`;
}

// The accent mesh's four soft blobs, in greys, for tiles that shouldn't take
// the accent. Much darker in dark mode, through the page's light-dark().
const NEUTRAL_ART = [
  "radial-gradient(70% 70% at 12% 16%, light-dark(#8f8f8f, #3a3a3a) 0%, transparent 100%)",
  "radial-gradient(65% 65% at 90% 12%, light-dark(#c4c4c4, #2c2c2c) 0%, transparent 100%)",
  "radial-gradient(75% 75% at 82% 94%, light-dark(#7d7d7d, #343434) 0%, transparent 100%)",
  "radial-gradient(68% 68% at 24% 90%, light-dark(#a8a8a8, #2f2f2f) 0%, transparent 100%)",
  "light-dark(#e4e4e4, #1f1f1f)",
].join(", ");

export function Backdrop({ art, children, className }: { art: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative aspect-[3/4] overflow-hidden", className)} style={{ background: art, ...useTileRadius().tile }}>
      <div className="pointer-events-none absolute inset-0 opacity-60 mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
      {children}
    </div>
  );
}

// The page's provider holds more names than the registry's IconName lists.
const useAllIcons = () => useIcons() as unknown as Record<string, IconComponent>;

// ── Menu over a landscape ────────────────────────────────────

const MENU: (IconName | null)[] = [
  "panel-left", "panel-right", null,
  "star", "pencil", "bell", null,
  "copy", "link", "folder", "corner-down-right", null,
  "settings",
];

const MENU_LABELS: Partial<Record<IconName, string>> = {
  "panel-left": "Compare side by side",
  "panel-right": "Open in Build",
  star: "Favorite",
  pencil: "Rename glyph",
  bell: "Watch for changes",
  copy: "Duplicate icon",
  link: "Copy SVG",
  folder: "Move to set…",
  "corner-down-right": "Reply in review",
  settings: "Settings",
};

function MenuTile() {
  const icons = useIcons();
  const art = useAccentArt();
  let index = 0;
  return (
    // From the top: a menu taller than the tile keeps its padding above and
    // is cut at the bottom.
    <Backdrop art={art} className="flex items-start justify-center p-6">
      <div className="relative w-full max-w-[260px]">
        <Dropdown>
          {MENU.map((slot, i) =>
            slot === null ? (
              <DropdownSeparator key={`sep-${i}`} />
            ) : (
              <MenuItem key={slot} index={index++} icon={icons[slot]} label={MENU_LABELS[slot] ?? slot} />
            ),
          )}
        </Dropdown>
      </div>
    </Backdrop>
  );
}

// ── Words and icons as one line of type ──────────────────────

const VERBS: [IconName, string][] = [
  ["search", "find"], ["copy", "copy"], ["plus", "add"], ["pencil", "edit"],
  ["link", "link"], ["bell", "notify"], ["mail", "send"], ["lock", "lock"],
  ["heart", "like"], ["star", "save"], ["calendar", "plan"], ["folder", "file"],
  ["inbox", "receive"], ["message-circle", "reply"], ["globe", "publish"],
  ["image", "frame"], ["play", "play"], ["pause", "pause"], ["rotate-ccw", "undo"],
  ["check", "finish"], ["sliders-horizontal", "adjust"], ["users", "share"],
  ["rocket", "ship"], ["lightbulb", "think"], ["brain", "learn"],
  ["paintbrush", "paint"], ["pipette", "pick"], ["clock", "wait"],
  ["home", "return"], ["shield", "protect"], ["moon", "dim"], ["sun", "brighten"],
  ["monitor", "present"], ["skip-forward", "skip"], ["scaling", "resize"],
  ["info", "explain"], ["loader", "load"], ["corner-down-left", "enter"], ["x", "close"],
];

// One more pass than the crop shows, so the bottom edge never runs dry.
const POSTER = [...VERBS, ...VERBS];

function PosterTile() {
  const icons = useIcons();
  // Body type with 16px icons, the pairing the set has to hold up in, blown
  // up 3.5x from the top-left corner. Scaled, the 48% measure runs to ~168%
  // of the tile, so every line bleeds off the right edge like a crop of a
  // wider poster.
  return (
    <div className="relative aspect-[3/4] overflow-hidden bg-[#1c1c1c] py-8 pl-8 sm:py-10 sm:pl-10" style={useTileRadius().tile}>
      <p
        className={cn("w-[48%] origin-top-left scale-[3.5] [text-wrap:wrap]", typeClass("body"))}
        style={{ fontVariationSettings: fontWeights.normal, color: "#fff" }}
      >
        {POSTER.map(([slot, word], i) => {
          const Icon = icons[slot];
          return (
            <Fragment key={i}>
              <span className="whitespace-nowrap">
                <Icon size={16} strokeWidth={1.5} className="mr-1 inline-block -translate-y-px align-middle" />
                {word}
                {i < POSTER.length - 1 ? "," : "."}
              </span>{" "}
            </Fragment>
          );
        })}
      </p>
    </div>
  );
}

// ── An app window, packed ────────────────────────────────────

// Icons whose Sharp and Pill drawings differ most, so the tile shows the switch.
const NAV: [string, string][] = [
  // The skill's icon; a set without it draws the pencil.
  ["pen-tool", "New icon"],
  ["search", "Search"],
  ["mail", "Requests"],
  ["calendar", "Releases"],
];

// An app's pages, not a list of threads.
const WORKSPACE: [string, string, string?][] = [
  ["home", "Overview"],
  ["shapes", "Icons"],
  ["users", "Members", "3"],
  ["scaling", "Sizes"],
];

const LIBRARY: [string, string][] = [
  ["image", "Assets"],
  ["copy", "Templates"],
  ["lock", "Licenses"],
  ["credit-card", "Billing"],
];

function SidebarTile() {
  const icons = useAllIcons();
  const PanelLeft = icons["panel-left"];
  const ArrowLeft = icons["arrow-left"];
  const ArrowRight = icons["arrow-right"];
  const Star = icons.star;
  const Folder = icons.folder;
  const radius = useTileRadius();
  return (
    <Backdrop art={NEUTRAL_ART}>
      {/* On a phone or any touch screen the sidebar's list doesn't scroll: a
          swipe over the tile scrolls the page, not the cropped window. */}
      <div
        className="absolute left-[8%] top-[6%] -bottom-10 -right-24 overflow-hidden border border-black/10 bg-background shadow-2xl max-md:[&_[data-sidebar=content]]:!overflow-hidden pointer-coarse:[&_[data-sidebar=content]]:!overflow-hidden"
        style={radius.window}
      >
        <SidebarProvider className="h-full min-h-0" persist={false} shortcut={null} width="17rem">
          <Sidebar collapsible="none" variant="inset" className="h-full">
            <SidebarHeader>
              <div className="flex h-8 items-center gap-2 px-2">
                {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                  <span key={c} className="size-3 rounded-full opacity-40" style={{ background: c }} />
                ))}
                {/* The window's controls as ghost buttons, so they answer the
                    pointer. Their 28px boxes are pulled in by the 6px each
                    adds around its 16px icon, so the icons stay where they were. */}
                <Button size="icon-compact" variant="ghost" aria-label="Toggle sidebar" className="ml-1.5 [&_svg]:!size-4">
                  <PanelLeft size={16} strokeWidth={1.5} />
                </Button>
                <Button size="icon-compact" variant="ghost" aria-label="Back" className="-mr-2 ml-auto [&_svg]:!size-4">
                  <ArrowLeft size={16} strokeWidth={1.5} />
                </Button>
                <Button size="icon-compact" variant="ghost" aria-label="Forward" disabled className="-mr-1.5 [&_svg]:!size-4">
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Button>
              </div>
              <SidebarMenu aria-label="Navigate">
                {NAV.map(([slot, label]) => (
                  <SidebarMenuItem key={label}>
                    <SidebarMenuButton icon={icons[slot] ?? icons.pencil}>{label}</SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupLabel>Workspace</SidebarGroupLabel>
                <SidebarGroupActions>
                  <SidebarGroupAction aria-label="Favorites">
                    <Star />
                  </SidebarGroupAction>
                  <SidebarGroupAction aria-label="New folder">
                    <Folder />
                  </SidebarGroupAction>
                </SidebarGroupActions>
                <SidebarMenu>
                  {WORKSPACE.map(([slot, label, badge], i) => (
                    <SidebarMenuItem key={label}>
                      <SidebarMenuButton icon={icons[slot]} isActive={i === 1}>
                        {label}
                      </SidebarMenuButton>
                      {badge && <SidebarMenuBadge>{badge}</SidebarMenuBadge>}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
              <SidebarGroup>
                <SidebarGroupLabel>Library</SidebarGroupLabel>
                <SidebarMenu>
                  {LIBRARY.map(([slot, label]) => (
                    <SidebarMenuItem key={label}>
                      <SidebarMenuButton icon={icons[slot]}>{label}</SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
          <SidebarInset className="min-h-0" />
        </SidebarProvider>
      </div>
    </Backdrop>
  );
}

// ── One glyph over the keyshapes ─────────────────────────────

// The 24 pixel grid behind every icon: one cell per unit, the canvas frame
// and its diagonals, and the keyshapes.
const PIXEL_LINES = Array.from({ length: 23 }, (_, n) => `M${n + 1} 0v24M0 ${n + 1}h24`).join("");

/** The diamond keyshape, drawn like the set's own diamond: its points on the
 *  2-unit padding, 20 across like the circle. Sharp has square points; with
 *  rounded corners the edges move out to 11 from the centre and the corner
 *  radius is 0.8 of the frames' (`guide`: 2.4 for Rounded, 3.6 for Pill), so
 *  the rounded points still land on, or just inside, the padding. */
export function diamondKeyshape(guide: number) {
  if (guide <= 0) return "M12 2L22 12L12 22L2 12Z";
  const e = 11;
  const r = guide * 0.8;
  const t = +(r / Math.SQRT2).toFixed(3);
  const f = (n: number) => +n.toFixed(3);
  const arc = `A${f(r)} ${f(r)} 0 0 1`;
  return [
    `M${f(12 + t)} ${f(12 - e + t)}`,
    `L${f(12 + e - t)} ${f(12 - t)}`, `${arc} ${f(12 + e - t)} ${f(12 + t)}`,
    `L${f(12 + t)} ${f(12 + e - t)}`, `${arc} ${f(12 - t)} ${f(12 + e - t)}`,
    `L${f(12 - e + t)} ${f(12 + t)}`, `${arc} ${f(12 - e + t)} ${f(12 - t)}`,
    `L${f(12 - t)} ${f(12 - e + t)}`, `${arc} ${f(12 + t)} ${f(12 - e + t)}Z`,
  ].join("");
}

/** The 24 grid behind a glyph on black: pixel cells, the canvas frame and its
 *  diagonals, and the keyshapes at `guide` radius, the diamond included.
 *  `frame` rounds the canvas, in px: the grid is cut to that radius and the
 *  frame drawn along it, so it sits flush in a rounded surface. */
export function KeylineGrid({ guide, frame, className }: { guide: number; frame?: CSSProperties["borderRadius"]; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="#444"
      strokeWidth={0.07}
      style={frame === undefined ? undefined : { borderRadius: frame, boxShadow: "inset 0 0 0 0.75px #444" }}
    >
      <path d={PIXEL_LINES} stroke="#1f1f1f" strokeWidth={0.04} />
      {/* Half a stroke in, so no edge of the frame falls outside the canvas. */}
      {frame === undefined && <rect x="0.035" y="0.035" width="23.93" height="23.93" />}
      <path d="M0 0l24 24M24 0L0 24" />
      <circle cx="12" cy="12" r="10" />
      <rect x="3" y="3" width="18" height="18" rx={guide} />
      <rect x="4" y="2" width="16" height="20" rx={guide} />
      <rect x="2" y="4" width="20" height="16" rx={guide} />
      <path d={diamondKeyshape(guide)} />
    </svg>
  );
}

// ── The same icon in all three corner styles ─────────────────

const CORNER_STYLES: { style: ShapeVariant; label: string }[] = [
  { style: "sharp", label: "Sharp" },
  { style: "rounded", label: "Rounded" },
  { style: "pill", label: "Pill" },
];
/** A column's own corner radius: like its icon, its grid, hover and
 *  selection surfaces keep their style's corners whatever the page's Radius. */
const cornerOf = (style: ShapeVariant) => shapeMap[style].containerRadius;
// Icons with corners worth comparing, from the section's own vector icons.
const CORNER_EXAMPLES = ["folder", "calendar", "image", "credit-card"];

/** Film scene 5 as a tile: one icon three times on its keyline grid, in
 *  Sharp, Rounded and Pill, moving through a few examples. Each column
 *  sets its own corner style, so the page's setting doesn't apply here. */
function CornersTile() {
  const icons = useAllIcons();
  const radius = useTileRadius();
  const { shape, setShape } = useShapeContext();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const list = useRef<HTMLDivElement>(null);
  // Fluid hover: one highlight glides from style to style under the pointer.
  const { activeIndex: hovered, itemRects, handlers, registerItem } = useFluidHover(list, { axis: "x" });
  const selectedIndex = CORNER_STYLES.findIndex((c) => c.style === shape);
  const selectedRect = itemRects[selectedIndex];
  const hoverRect = hovered !== null && hovered !== selectedIndex ? itemRects[hovered] : null;
  const hoverRadius = hovered !== null ? cornerOf(CORNER_STYLES[hovered].style) : 0;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % CORNER_EXAMPLES.length), 2400);
    return () => clearInterval(id);
  }, []);
  const slot = CORNER_EXAMPLES[i];
  const Icon = icons[slot];
  // Tabs: ← → (and Home, End) move the selection and its focus, so one Tab
  // stop sets the Radius.
  const onKeyDown = (e: React.KeyboardEvent, at: number) => {
    const last = CORNER_STYLES.length - 1;
    const to =
      e.key === "ArrowRight" ? (at === last ? 0 : at + 1)
      : e.key === "ArrowLeft" ? (at === 0 ? last : at - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (to === null) return;
    e.preventDefault();
    setShape(CORNER_STYLES[to].style);
    tabs.current[to]?.focus();
  };
  return (
    <div style={radius.tile} className="@container relative overflow-hidden bg-[#141414] p-4 md:col-span-2 @2xl:p-6">
      {/* The three styles are the site's Radius: picking one sets it for the
          whole page, and the page's Radius shows here as the selection. */}
      <div
        ref={list}
        role="tablist"
        aria-label="Radius"
        className="relative grid grid-cols-3 gap-2 @2xl:gap-4"
        onMouseMove={handlers.onMouseMove}
        onMouseEnter={handlers.onMouseEnter}
        onMouseLeave={handlers.onMouseLeave}
      >
        {/* The selected style's surface, gliding to the next one. */}
        {selectedRect && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute bg-white/[0.08]"
            initial={false}
            animate={{ left: selectedRect.left, top: selectedRect.top, width: selectedRect.width, height: selectedRect.height, borderRadius: cornerOf(shape) }}
            transition={spring.moderate}
          />
        )}
        <AnimatePresence>
          {hoverRect && (
            <motion.span
              key="hover"
              aria-hidden
              className="pointer-events-none absolute bg-white/[0.04]"
              initial={{ ...hoverRect, borderRadius: hoverRadius, opacity: 0 }}
              animate={{ ...hoverRect, borderRadius: hoverRadius, opacity: 1 }}
              exit={{ opacity: 0, transition: spring.fast.exit }}
              transition={{ ...spring.fast, opacity: { duration: 0.08 } }}
            />
          )}
        </AnimatePresence>
        {CORNER_STYLES.map(({ style, label }, at) => {
          const selected = shape === style;
          return (
            <button
              key={style}
              ref={(el) => {
                tabs.current[at] = el;
                registerItem(at, el);
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setShape(style)}
              onKeyDown={(e) => onKeyDown(e, at)}
              className="relative flex cursor-pointer flex-col items-center gap-4 pb-4 outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
              style={{ borderRadius: cornerOf(style) }}
            >
              <span className="relative aspect-square w-full max-w-[240px]">
                <KeylineGrid guide={GUIDE_RADIUS[style]} frame={cornerOf(style)} className="absolute inset-0 size-full" />
                <ShapeProvider defaultShape={style}>
                  {/* InputCopy's icon swap, the old icon out before the new one
                      in, on the moderate spring. At this size the scale stays
                      slight and a blur carries the change. The columns go left
                      to right, 20ms apart: the delay is on the exit alone,
                      since each enter already waits for its own exit. */}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={slot}
                      className="absolute inset-0"
                      style={{ color: "#fff" }}
                      initial={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
                      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                      exit={{ opacity: 0, scale: 0.96, filter: "blur(4px)", transition: { ...spring.moderate, delay: at * 0.02 } }}
                      transition={spring.moderate}
                    >
                      {Icon && <Icon size={240} strokeWidth={1.5} className="size-full" />}
                    </motion.span>
                  </AnimatePresence>
                </ShapeProvider>
              </span>
              <span
                className="relative font-mono text-[12px] transition-colors duration-80"
                style={{ color: selected ? "#fff" : "rgb(255 255 255 / 0.6)" }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Every stroke with its matching text weight ───────────────

// The strokes a page can set and the body weight each one gives its text:
// 250 / 300 / 350 / 400 / 450.
const STROKE_STEPS = [1, 1.25, 1.5, 1.75, 2].map((stroke) => ({ stroke, weight: strokeWeight(stroke, 400, 1) }));
/** The stroke whose body weight is nearest `weight`, for the weight slider. */
const strokeForWeight = (weight: number) =>
  STROKE_STEPS.reduce((a, b) => (Math.abs(b.weight - weight) < Math.abs(a.weight - weight) ? b : a)).stroke;

/** One icon and one word at a stroke and the weight it gives the page's
 *  text, with a slider for each: they move together. When the page lets the
 *  tiles set its stroke (StrokeWeight's onStrokeChange), the sliders set the
 *  whole page's. */
function WeightsTile() {
  const icons = useAllIcons();
  const radius = useTileRadius();
  // The page's icons may already be scaled to its stroke (usePageStroke):
  // undo it, so each one draws at its own.
  const pageStroke = usePageStroke();
  const Icon = icons.search;
  // The page's stroke when the page lets the sliders set it (every icon and
  // text on the page follows), else the tile's own.
  const setPageStroke = useContext(SetPageStrokeContext);
  const [ownStroke, setOwnStroke] = useState(1.5);
  const stroke = setPageStroke ? pageStroke : ownStroke;
  const setStroke = setPageStroke ?? setOwnStroke;
  const current = STROKE_STEPS.find((s) => s.stroke === stroke) ?? STROKE_STEPS[2];
  return (
    <div style={radius.tile} className="@container relative overflow-hidden bg-[#141414] px-6 pb-10 pt-16 md:col-span-2">
      <div className="flex flex-col items-center gap-6" style={{ color: "#fff" }}>
        <div className="flex items-center gap-4">
          {Icon && <Icon size={56} strokeWidth={(current.stroke * 1.5) / pageStroke} className="size-12 @3xl:size-16" />}
          <span
            className="weight-fixed text-[40px] leading-none @3xl:text-[56px]"
            style={{ fontVariationSettings: `'wght' ${current.weight}, 'opsz' 14` }}
          >
            Search
          </span>
        </div>
        {/* Two sliders, one value: the stroke and the weight it gives the
            text move together, whichever you drag. The tile is dark in
            either theme: so are the sliders. */}
        <div className="dark flex w-full max-w-[280px] flex-col gap-2 text-foreground">
          <Slider
            size="default"
            value={stroke}
            onChange={(v) => setStroke(typeof v === "number" ? v : v[0])}
            min={1}
            max={2}
            step={0.25}
            label="Stroke width"
            formatValue={(v) => `${v}px`}
          />
          <Slider
            size="default"
            value={current.weight}
            onChange={(v) => setStroke(strokeForWeight(typeof v === "number" ? v : v[0]))}
            min={250}
            max={450}
            step={50}
            label="Font-weight"
          />
        </div>
      </div>
    </div>
  );
}

/** An icon's outline as a vector editor shows it: the path at hairline
 *  weight, each curve's control points on their handles, and the anchor
 *  points, square, on top, all in white. Sized like the canvas it covers. */
function OutlineView({ outline, className }: { outline: Outline; className: string }) {
  const handles: [Pt, Pt][] = [];
  const controls: Pt[] = [];
  const anchors = new Map<string, Pt>();
  const anchor = (p: Pt) => anchors.set(`${p[0].toFixed(2)},${p[1].toFixed(2)}`, p);
  for (const s of outline.segments) {
    anchor(s.to);
    if (s.kind === "C") {
      handles.push([s.from, s.c1], [s.to, s.c2]);
      controls.push(s.c1, s.c2);
    }
  }
  const A = 0.32; // anchor square, in canvas units
  const C = 0.17; // control point radius
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden overflow="visible">
      <path d={outline.d} stroke="#fff" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <g stroke="#fff" strokeWidth={1} vectorEffect="non-scaling-stroke">
        {handles.map(([a, b], k) => (
          <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      {controls.map((c, k) => (
        <circle key={k} cx={c[0]} cy={c[1]} r={C} fill="#fff" />
      ))}
      {[...anchors.values()].map((p, k) => (
        <rect
          key={k}
          x={p[0] - A / 2}
          y={p[1] - A / 2}
          width={A}
          height={A}
          fill="#000"
          stroke="#fff"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function KeylineTile({
  slots,
  pixels = false,
}: {
  slots: IconName[];
  pixels?: boolean;
}) {
  const icons = useIcons();
  const guide = GUIDE_RADIUS[useShape().variant];
  const radius = useTileRadius();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % slots.length), 1400);
    return () => clearInterval(id);
  }, [paused, slots.length]);

  // The icon fills the canvas, hundreds of pixels wide: ask for it at that
  // size, so an icon drawn as an image isn't a 24px one stretched.
  // Rounded up to 128px steps, so resizing doesn't fetch a PNG per pixel.
  const canvasRef = useRef<HTMLSpanElement>(null);
  const [drawnSize, setDrawnSize] = useState(24);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const css = entry.contentRect.width * (window.devicePixelRatio || 1);
      setDrawnSize(Math.max(24, Math.ceil(css / 128) * 128) / (window.devicePixelRatio || 1));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const slot = slots[i];
  const Icon = icons[slot];
  // Inspect: while the pointer is on the icon itself (the tile pauses as soon
  // as it enters the tile), the icon's outline as a vector editor shows it,
  // read back from the SVG it just drew. An icon drawn as an image has none,
  // and stays as it is.
  const [overIcon, setOverIcon] = useState(false);
  const [outline, setOutline] = useState<Outline | null>(null);
  // The icon on the canvas: during a swap the old one stays until it's out,
  // so the outline is read once the new one has mounted.
  const [shownSlot, setShownSlot] = useState(slot);
  useLayoutEffect(() => {
    const svg = canvasRef.current?.querySelector("svg");
    setOutline(overIcon && svg ? readOutline(svg) : null);
  }, [overIcon, shownSlot, drawnSize, guide]);
  const inspecting = !!outline?.segments.length;
  // Wide tile: the square canvas sizes by height so it never overflows.
  const canvas = cn(
    "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
    pixels ? "w-[82%] md:h-[82%] md:w-auto md:aspect-square" : "w-[82%]",
  );
  return (
    <button
      type="button"
      // Left half steps back, right half steps forward (and ← / →).
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const back = e.clientX - r.left < r.width / 2;
        setI((n) => (n + (back ? slots.length - 1 : 1)) % slots.length);
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        setI((n) => (n + (e.key === "ArrowLeft" ? slots.length - 1 : 1)) % slots.length);
      }}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => {
        setPaused(false);
        setOverIcon(false);
      }}
      aria-label={`Showing ${slot}. Left half or ← for the previous icon, right half or → for the next`}
      style={radius.tile}
      className={cn(
        "relative overflow-hidden bg-black text-left",
        pixels ? "aspect-[3/4] md:col-span-2 md:aspect-[2/1]" : "aspect-[3/4]",
      )}
    >
      {/* 24-unit canvas, 2-unit padding: circle 20, square 18, portrait 16×20, landscape 20×16 */}
      {pixels ? (
        <KeylineGrid guide={guide} className={canvas} />
      ) : (
        <svg viewBox="0 0 24 24" className={canvas} fill="none" stroke="#2a2a2a" strokeWidth={0.08}>
          <circle cx="12" cy="12" r="10" />
          <rect x="3" y="3" width="18" height="18" rx={guide} />
          <rect x="4" y="2" width="16" height="20" rx={guide} />
          <rect x="2" y="4" width="20" height="16" rx={guide} />
          <path d="M12 0v24M0 12h24M0 0l24 24M24 0L0 24" strokeDasharray="0.3 0.3" />
        </svg>
      )}
      <span
        ref={canvasRef}
        className={cn(canvas, "transition-opacity duration-150")}
        style={{ color: "#fff", opacity: inspecting ? 0.14 : 1 }}
      >
        {/* The corner styles tile's swap: the old icon out before the new one
            in, a slight scale and a blur, on the fast spring: the tile
            cycles on its own, so the change stays brief. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={slot}
            ref={(el) => {
              if (el) setShownSlot(slot);
            }}
            className="block"
            initial={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
            transition={spring.fast}
          >
            <Icon size={drawnSize} strokeWidth={1.5} className="h-auto w-full" />
          </motion.span>
        </AnimatePresence>
      </span>
      {inspecting && outline && <OutlineView outline={outline} className={canvas} />}
      {/* The icon's square: hovering it turns the inspect view on. */}
      <span
        aria-hidden
        className={canvas}
        onPointerEnter={() => setOverIcon(true)}
        onPointerLeave={() => setOverIcon(false)}
      />
      <span className="absolute inset-x-6 bottom-5 flex items-baseline justify-between font-mono text-[12px]"
        style={{ color: "rgb(255 255 255 / 0.6)" }}>
        <span>{slot}</span>
      </span>
    </button>
  );
}

// ── An AI composer, mid-conversation ─────────────────────────

const THREAD: { from: "you" | "ai"; text: string }[] = [
  { from: "you", text: "Why do my icons look blurry at 16px?" },
  { from: "ai", text: "Strokes sit on half pixels. Snap each one to the 24 grid and keep 3 units between parts so they never merge." },
  { from: "you", text: "And why does the circle look smaller than the square?" },
  { from: "ai", text: "Optical size. Draw circles to 20 units and squares to 18, so both read the same weight." },
];

function ComposerTile() {
  const icons = useAllIcons();
  const tool = (slot: string, label: string) => {
    const Icon = icons[slot];
    return (
      <Tooltip key={slot} content={label}>
        <Button size="icon-compact" variant="ghost" aria-label={label}>
          <Icon size={16} strokeWidth={1.5} />
        </Button>
      </Tooltip>
    );
  };
  const Send = icons["arrow-up"];
  const radius = useTileRadius();
  return (
    // A dark tile in either theme, so its text and surfaces take the dark tokens.
    <div className="dark relative aspect-[3/4] overflow-hidden bg-[#1c1c1c]" style={radius.tile}>
      {/* The thread at one and a half times its size, held by its bottom
          left corner: the tile shows the icons under an answer and in the
          composer, and crops the rest. p-4 scales to the other tiles' p-6. */}
      <div className="absolute inset-0 flex origin-bottom-left scale-[1.5] flex-col justify-end gap-3 p-4">
      {THREAD.map(({ from, text }, i) =>
        from === "you" ? (
          // ChatMessage's user bubble: the accent mixed into the page.
          <div
            key={i}
            className={cn(
              "ml-auto max-w-[80%] bg-[color-mix(in_oklab,var(--accent),var(--background)_45%)] px-3.5 py-2 text-foreground",
              typeClass("subtitle"),
            )}
            style={radius.bubble}
          >
            {text}
          </div>
        ) : (
          // ChatMessage's reply: plain text, no bubble.
          <div key={i} className="max-w-[92%]">
            <p className={cn("py-2 text-foreground", typeClass("subtitle"))}>{text}</p>
            {/* The answer's actions, under the message. */}
            <TooltipGroup>
              <div className="mt-1 flex">
                {tool("copy", "Copy")}
                {tool("thumbs-up", "Good answer")}
                {tool("thumbs-down", "Bad answer")}
                {tool("refresh", "Retry")}
                {tool("share", "Share")}
              </div>
            </TooltipGroup>
          </div>
        ),
      )}
      {/* The real InputMessage frame, a step lighter (surface 4) so it reads on the dark tile. */}
      <div className={cn("p-3", surfaceClasses(4, 4))} style={radius.panel}>
        <p className="px-1 pb-3 text-[13px] text-muted-foreground">Ask about any icon, @ to mention a slot</p>
        <TooltipGroup>
        <div className="flex items-center">
          {tool("plus", "Add")}
          {tool("paperclip", "Attach")}
          {tool("at-sign", "Mention")}
          <span className="ml-auto flex items-center gap-1">
            {tool("mic", "Dictate")}
            <Tooltip content="Send">
              <Button size="icon-compact" aria-label="Send">
                <Send size={16} strokeWidth={1.5} />
              </Button>
            </Tooltip>
          </span>
        </div>
        </TooltipGroup>
      </div>
      </div>
    </div>
  );
}

// ── A writing toolbar over its own text ──────────────────────

const FORMAT: (string | null)[] = [
  "mouse-pointer-2", "pencil", "underline", "strikethrough", null,
  "link", "code", null,
  "trash", "list-ordered", "list-checks", "quote",
];

// One row always: as the tile narrows, these go first, then the second set.
// The cursor, pencil, link and trash always stay, one per group.
const FORMAT_DROP: Record<string, string> = {
  strikethrough: "hidden @[440px]:inline-flex",
  "list-checks": "hidden @[440px]:inline-flex",
  quote: "hidden @[440px]:inline-flex",
  underline: "hidden @[330px]:inline-flex",
  code: "hidden @[330px]:inline-flex",
  "list-ordered": "hidden @[330px]:inline-flex",
};

const FORMAT_LABEL: Record<string, string> = {
  "mouse-pointer-2": "Select", pencil: "Edit", underline: "Underline", strikethrough: "Strikethrough",
  link: "Link", code: "Code", trash: "Delete", "list-ordered": "Numbered list",
  "list-checks": "Checklist", quote: "Quote",
};

function ToolbarTile() {
  const icons = useAllIcons();
  const art = useAccentArt();
  const radius = useTileRadius();
  return (
    <Backdrop art={art} className="@container flex flex-col justify-center gap-6 p-8">
      {/* A heading in the site's Headings font (the right panel's setting, or F). */}
      <h2 className="font-heading-display relative text-[34px] leading-[1.15]" style={{ color: "#fff", fontVariationSettings: fontWeights.semibold }}>
        Every detail holds at 16px
      </h2>
      {/* Real toolbar buttons: hover, press and a tooltip on each. Kept in
          the dark theme so it reads the same on the accent in either mode. */}
      <TooltipGroup>
      <div className="dark relative flex w-max items-center bg-background p-1.5 text-foreground shadow-xl" style={radius.panel}>
        {FORMAT.map((slot, i) => {
          if (!slot) return <span key={i} className="mx-1 h-5 w-px bg-border" />;
          const Icon = icons[slot];
          return (
            <Tooltip key={slot} content={FORMAT_LABEL[slot]}>
              {/* Larger than a compact toolbar, so the icons read from afar. */}
              <Button size="icon" variant="ghost" aria-label={FORMAT_LABEL[slot]} className={cn("!size-10 [&_svg]:!size-5", FORMAT_DROP[slot])}>
                <Icon size={20} strokeWidth={1.5} />
              </Button>
            </Tooltip>
          );
        })}
      </div>
      </TooltipGroup>
    </Backdrop>
  );
}

// ── Settings rows ────────────────────────────────────────────

const TOGGLES: [string, string][] = [
  ["bell", "Snap to pixels"],
  ["lock", "Lock aspect ratio"],
  ["eye", "Show keylines"],
  ["moon", "Preview on dark"],
];

const LINKS: [string, string][] = [
  ["user", "Libraries"],
  ["globe", "Export formats"],
  ["keyboard", "Shortcuts"],
  ["credit-card", "Licenses"],
];

function SettingsTile() {
  const icons = useAllIcons();
  const art = useAccentArt();
  const [on, setOn] = useState<Record<string, boolean>>({ "Snap to pixels": true, "Preview on dark": true });
  const Chevron = icons["chevron-right"];
  const radius = useTileRadius();
  return (
    <Backdrop art={art} className="flex items-center justify-center p-6">
      <div className="w-full max-w-[300px] bg-background p-2 text-[13px] shadow-xl" style={radius.panel}>
        {TOGGLES.map(([slot, label]) => {
          const Icon = icons[slot];
          return (
            // The Switch is a whole row; reversed, its label sits left by the
            // icon and its track goes to the far right, like the settings rows.
            <div key={label} className="flex h-10 items-center pl-2">
              {/* The icon takes its label's color: the Switch dims the label when off. */}
              <Icon
                size={16}
                strokeWidth={1.5}
                className={cn("shrink-0 transition-[color] duration-80", on[label] ? "text-foreground" : "text-muted-foreground")}
              />
              <Switch
                className="min-w-0 flex-1 flex-row-reverse justify-between pl-3 pr-2"
                label={label}
                checked={!!on[label]}
                onToggle={() => setOn((p) => ({ ...p, [label]: !p[label] }))}
              />
            </div>
          );
        })}
        <div className="my-1 h-px bg-border" />
        {LINKS.map(([slot, label]) => {
          const Icon = icons[slot];
          return (
            <div key={label} className="flex h-10 items-center gap-3 px-2">
              <Icon size={16} strokeWidth={1.5} className="text-muted-foreground" />
              <span className="mr-auto">{label}</span>
              <Chevron size={16} strokeWidth={1.5} className="text-muted-foreground" />
            </div>
          );
        })}
      </div>
    </Backdrop>
  );
}

// ── One row of icons at every size ───────────────────────────

const SHEET: string[] = ["search", "shield-check", "bell", "folder", "user", "scan-search", "trash", "calendar", "mail", "clipboard-check"];
const SHEET_SIZES = [12, 16, 20, 24, 32, 48];

function SizesTile() {
  const icons = useAllIcons();
  // A set without some of these leaves them out: the row stays a row.
  const sheet = SHEET.filter((slot) => icons[slot]);
  return (
    <div style={useTileRadius().tile} className="flex flex-col justify-center gap-5 overflow-hidden border border-border bg-background p-8 md:col-span-2">
      {SHEET_SIZES.map((px) => (
        <div key={px} className="flex items-center" style={{ gap: px * 0.9 }}>
          {sheet.map((slot) => {
            const Icon = icons[slot];
            return <Icon key={slot} size={px} strokeWidth={1.5} />;
          })}
        </div>
      ))}
    </div>
  );
}

// ── The whole set ────────────────────────────────────────────

/** How much larger the whole-set search draws than the library's field. */
const SEARCH_ZOOM = 1.5;
/** The library field's padding before its icon (px-3), before the zoom. */
const SEARCH_PAD = 12;
/** The library field's height (h-9), before the zoom. */
const SEARCH_HEIGHT = 36;

function SpecimenTile({
  slots,
  icons: own,
  empty,
}: {
  slots: string[];
  icons?: Record<string, IconComponent>;
  /** What the tile says when a search finds nothing; a plain line when not given. */
  empty?: (query: string) => ReactNode;
}) {
  const all = useAllIcons();
  const icons = own ?? all;
  const art = useAccentArt();
  const [query, setQuery] = useState("");
  // Every word typed has to be in the name: "arrow up" finds arrow-up-right.
  const words = query.toLowerCase().split(/[\s-]+/).filter(Boolean);
  const shown = words.length ? slots.filter((slot) => words.every((w) => slot.includes(w))) : slots;
  // The field is drawn half again as large (SEARCH_ZOOM), so its 16px icon
  // lands at the grid's 24px; the stroke is thinned by as much, so it lands
  // on the grid's stroke too, and still wakes on hover and focus.
  const SearchIcon = all.search;
  const SearchGlyph = useMemo<IconComponent>(
    () =>
      function SearchGlyph({ strokeWidth = 1.5, ...props }) {
        return <SearchIcon {...props} strokeWidth={Number(strokeWidth) / SEARCH_ZOOM} />;
      },
    [SearchIcon],
  );
  // The grid centers each icon in a cell that stretches with the tile, so
  // its first icon sits a few px in from the edge. The field moves left by
  // the rest of its own padding, so both icons start at the same x, and up
  // by as much as it takes for the search icon to sit as far from the
  // tile's top as from its left.
  const gridRef = useRef<HTMLDivElement>(null);
  const [inset, setInset] = useState(0);
  const pull = SEARCH_PAD * SEARCH_ZOOM - inset;
  const lift = (SEARCH_HEIGHT * SEARCH_ZOOM - 24) / 2 - inset;
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      const cell = grid.firstElementChild?.getBoundingClientRect().width;
      if (cell) setInset((cell - 24) / 2);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);
  return (
    <Backdrop art={art} className="aspect-auto p-8 md:col-span-2">
      {/* The real InputField, bare on the mesh: dark tokens for white text,
          no outline at rest (focus still draws one), and a placeholder
          lifted so it reads on the light blue. */}
      <div className="relative mb-8" style={{ marginLeft: -pull, marginTop: -lift }}>
      <div
        className="dark text-foreground"
        style={{ "--border": "transparent", "--muted-foreground": "rgb(255 255 255 / 0.9)", zoom: SEARCH_ZOOM } as CSSProperties}
      >
        <InputGroup className="w-full">
          <InputField
            index={0}
            label="Search icons"
            labelHidden
            placeholder={`Search ${slots.length} icons`}
            icon={SearchGlyph}
            value={query}
            onChange={setQuery}
          />
        </InputGroup>
      </div>
      </div>
      {shown.length === 0 && (
        <div className="relative py-12" style={{ color: "#fff" }}>
          {empty ? (
            empty(query.trim())
          ) : (
            <p className={cn("text-center", typeClass("subtitle"))}>No icon matches &ldquo;{query.trim()}&rdquo;.</p>
          )}
        </div>
      )}
      {/* Each icon's name in the library's tooltip: one bubble that glides
          from icon to icon under the pointer. */}
      <TooltipGroup>
        {/* The whole set is some 4,000px tall on a phone: past two screens
            the grid scrolls inside the tile, the search staying above it.
            It runs to the tile's bottom edge, which cuts the last row in
            view; the tile's padding comes back under the last icons. */}
        <div className="relative -mb-8 max-h-[210svh] overflow-y-auto pb-8 [scrollbar-color:rgb(255_255_255/0.5)_transparent] [scrollbar-width:thin]">
        <div ref={gridRef} className="relative grid grid-cols-[repeat(auto-fill,minmax(36px,1fr))] gap-y-4" style={{ color: "#fff" }}>
          {shown.map((slot) => {
            const Icon = icons[slot];
            return (
              <span key={slot} className="flex justify-center">
                <Tooltip content={slot}>
                  <span className="inline-flex">
                    <Icon size={24} strokeWidth={1.5} />
                  </span>
                </Tooltip>
              </span>
            );
          })}
        </div>
        </div>
      </TooltipGroup>
    </Backdrop>
  );
}


/** How the sections read: "display", the icon site's headlines and large
 *  buttons, or "docs", the docs site's page-title headings and smaller
 *  buttons. */
const SectionsStyleContext = createContext<"display" | "docs">("display");

/** A section's display headline and its one paragraph, across the grid. */
export function SectionHeading({ id, title, children }: { id?: string; title: ReactNode; children?: ReactNode }) {
  if (useContext(SectionsStyleContext) === "docs") {
    // A doc page's section heading: the page title's style (DocPage's h1, the
    // display role in bold) as an h2, and a body line; 80px of padding after
    // the tiles above, 40px on the page's first.
    return (
      <div id={id} className="flex scroll-mt-6 flex-col gap-2 pt-20 first:pt-10 md:col-span-2">
        <h2 className="text-site-display text-foreground leading-none" style={{ fontVariationSettings: fontWeights.bold }}>
          {title}
        </h2>
        {children && <p className="text-site-body text-muted-foreground">{children}</p>}
      </div>
    );
  }
  return (
    <div id={id} className="@container flex scroll-mt-6 flex-col items-start gap-4 pb-4 pt-24 md:col-span-2">
      <h2
        className="font-heading-display max-w-[18ch] text-[28px] leading-[1.1] text-foreground [text-wrap:balance] @md:text-[34px] @2xl:text-[40px]"
        style={{ fontVariationSettings: fontWeights.semibold }}
      >
        {title}
      </h2>
      {children && <p className="max-w-[56ch] text-[15px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">{children}</p>}
    </div>
  );
}

// ── Calls to action ──────────────────────────────────────────

// The big button's corners, by Radius: a scaled-up button keeps its shape.
const CTA_RADIUS: Record<ShapeVariant, number> = { sharp: 1, rounded: 20, pill: 999 };

// Hover on the moderate spring token (160ms in, its 120ms exit out, no
// overshoot), as CSS: the button grows and the arrow nudges on it.
const CTA_MOTION = {
  "--cta-in": `${spring.moderate.duration * 1000}ms`,
  "--cta-out": `${spring.moderate.exit.duration * 1000}ms`,
} as React.CSSProperties;
const CTA_MOVE =
  "transition-transform ease-[cubic-bezier(0.22,1,0.36,1)] duration-[var(--cta-out)] group-hover:duration-[var(--cta-in)] motion-reduce:transition-none";

/** A primary button scaled up in a plain tile, a set icon leading. The
 *  whole tile is the control: a link when `href` is given, else a button,
 *  which `wrap` can make the trigger of something (a dialog). */
export function CtaTile({
  icon,
  label,
  caption,
  href,
  wrap,
}: {
  icon: string;
  label: string;
  caption: ReactNode;
  href?: string;
  wrap?: (control: ReactElement) => ReactNode;
}) {
  const icons = useAllIcons();
  const Icon = icons[icon];
  const Arrow = icons["arrow-right"];
  const radius = useTileRadius();
  const shape = useShape();
  // Both icons at one size and stroke, so they weigh the same either side
  // of the label.
  const docs = useContext(SectionsStyleContext) === "docs";
  const iconClass = docs ? "size-5 shrink-0" : "size-5 shrink-0 @md:size-6 @2xl:size-8";
  const className =
    (docs ? "py-10 gap-4 " : "py-16 gap-5 ") +
    "@container group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden px-4 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring,#6B97FF)] md:col-span-2";
  const style = { ...radius.tile, ...CTA_MOTION };
  const content = (
    <>
      <span
        // One line always: the label scales with the tile instead of wrapping.
        className={cn(
          "relative inline-flex items-center whitespace-nowrap bg-foreground text-background group-hover:scale-[1.03] group-active:scale-[0.98]",
          docs
            ? "h-11 gap-2 px-4 text-[15px]"
            : "h-14 gap-2.5 px-5 text-[17px] @md:h-16 @md:gap-3 @md:px-6 @md:text-[22px] @2xl:h-20 @2xl:gap-4 @2xl:px-8 @2xl:text-[28px]",
          CTA_MOVE,
        )}
        // Normal weight, which follows the stroke as the icons do: label and
        // icons stay one weight at every stroke.
        style={{ borderRadius: CTA_RADIUS[shape.variant], fontVariationSettings: fontWeights.normal }}
      >
        {Icon && <Icon size={32} strokeWidth={1.5} className={iconClass} />}
        {label}
        {Arrow && <Arrow size={32} strokeWidth={1.5} className={cn(iconClass, CTA_MOVE, "group-hover:translate-x-1")} />}
      </span>
      <span className="relative text-[13px] text-muted-foreground">{caption}</span>
    </>
  );
  const control = href ? (
    <a href={href} className={className} style={style}>
      {content}
    </a>
  ) : (
    <button type="button" className={className} style={style}>
      {content}
    </button>
  );
  return wrap ? wrap(control) : control;
}

// ── The skill ────────────────────────────────────────────────

// The skill is always named the way you type it, as inline code, so the page
// teaches the command along with the name.
export const SKILL = "/fluid-functionalism-icons";

/** `wrap` lets the name break at its hyphens: for a headline, where its one
 *  line would be wider than a phone. `accent` tints its highlight with the
 *  app's accent instead of the text's colour. */
export function SkillName({ wrap = false, accent = false }: { wrap?: boolean; accent?: boolean }) {
  return (
    // The site styles `code` in the foreground colour; the name takes its
    // text's colour instead, so it reads on a primary button too.
    <code
      className={cn(
        "rounded-[4px] px-1 py-px font-mono text-[0.88em]",
        accent
          ? "bg-[color-mix(in_oklab,var(--fluid-accent,#6B97FF)_28%,transparent)]"
          : "bg-[color-mix(in_oklab,currentColor_12%,transparent)]",
        wrap ? "box-decoration-clone" : "whitespace-nowrap",
      )}
      style={{ color: "inherit" }}
    >
      {SKILL}
    </code>
  );
}

/** Where the film is served: the icon site. It plays from there on any page. */
export const ICONS_SITE = "https://icons.fluidfunctionalism.com";

/** The video's three beats, by where each starts in the film (seconds).
 *  The second covers both picks: the metaphor (8s) and the draft (11s). */
const SKILL_STEPS: { at: number; title: string }[] = [
  { at: 0, title: "Ask for a new icon" },
  { at: 8, title: "Pick your favourite" },
  { at: 18, title: "Use it, ask for more" },
];
const FILM_LENGTH = 29.5;

/** The skill at work: its heading, the film, and the steps following along.
 *  `origin` is where the film is served from ("" on the icon site itself). */
export function SkillFilm({ origin = ICONS_SITE }: { origin?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const radius = useTileRadius();
  return (
    <>
      <SectionHeading
        title={
          <>
            Missing an icon?
            <br />
            Type <SkillName wrap accent />
          </>
        }
      />
      <div className="@container flex flex-col gap-3 md:col-span-2">
        <div style={radius.tile} className="relative aspect-video overflow-hidden border border-border bg-background">
          <FilmVideo ref={video} origin={origin} />
        </div>
        <FilmSteps video={video} />
      </div>
    </>
  );
}

/** The film's steps under it, as one list in the system's manner: the step
 *  playing sits on a surface that glides to the next one, a bar along its
 *  bottom filling as the step plays, its title at the selected weight; the hover highlight glides
 *  under the pointer, and a click jumps the film there. Its own component, so the per-frame
 *  progress only re-renders the steps, not the hero around them. */
function FilmSteps({ video }: { video: React.RefObject<HTMLVideoElement | null> }) {
  const sizeVariant = useSizeVariant();
  const shape = useShape();
  const list = useRef<HTMLOListElement>(null);
  const { activeIndex: hovered, itemRects, handlers, registerItem } = useFluidHover(list, { axis: "xy" });
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    let frame = 0;
    const tick = () => {
      const t = el.currentTime;
      const i = SKILL_STEPS.findLastIndex((s) => t >= s.at);
      const end = SKILL_STEPS[i + 1]?.at ?? FILM_LENGTH;
      setStep(i);
      setProgress((t - SKILL_STEPS[i].at) / (end - SKILL_STEPS[i].at));
      frame = requestAnimationFrame(tick);
    };
    const start = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); };
    const stop = () => cancelAnimationFrame(frame);
    el.addEventListener("play", start);
    el.addEventListener("pause", stop);
    return () => { stop(); el.removeEventListener("play", start); el.removeEventListener("pause", stop); };
  }, [video]);

  const seek = (i: number) => {
    const el = video.current;
    if (!el) return;
    el.currentTime = SKILL_STEPS[i].at;
    setStep(i);
    setProgress(0);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) el.play().catch(() => {});
  };

  const stepRect = itemRects[step];
  const hoverRect = hovered !== null && hovered !== step ? itemRects[hovered] : null;
  const borderRadius = shape.containerRadius;

  return (
    <ol
      ref={list}
      className="relative grid grid-cols-1 gap-1 @xl:grid-cols-3"
      onMouseMove={handlers.onMouseMove}
      onMouseEnter={handlers.onMouseEnter}
      onMouseLeave={handlers.onMouseLeave}
    >
      {/* The playing step's surface, gliding to the next; the bar along its
          bottom edge is the step's progress, with the surface as its track. */}
      {stepRect && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute overflow-hidden bg-foreground/[0.05]"
          initial={false}
          animate={{ left: stepRect.left, top: stepRect.top, width: stepRect.width, height: stepRect.height, borderRadius }}
          transition={spring.moderate}
        >
          <span className="absolute bottom-0 left-0 h-0.5 bg-foreground/20" style={{ width: `${progress * 100}%` }} />
        </motion.span>
      )}
      <AnimatePresence>
        {hoverRect && (
          <motion.span
            key="hover"
            aria-hidden
            className="pointer-events-none absolute bg-foreground/[0.04]"
            initial={{ ...hoverRect, borderRadius, opacity: 0 }}
            animate={{ ...hoverRect, borderRadius, opacity: 1 }}
            exit={{ opacity: 0, transition: spring.fast.exit }}
            transition={{ ...spring.fast, opacity: { duration: 0.08 } }}
          />
        )}
      </AnimatePresence>
      {SKILL_STEPS.map((s, i) => (
        <li key={s.title} className="flex">
          <button
            ref={(el) => registerItem(i, el)}
            type="button"
            onClick={() => seek(i)}
            aria-current={i === step ? "step" : undefined}
            className="relative flex w-full cursor-pointer flex-col p-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
            style={{ borderRadius }}
          >
            {/* The selected weight on the playing step; the weight tokens
                hold the width, so nothing shifts. */}
            <span
              className={cn(
                "transition-[color,font-variation-settings] duration-80",
                typeClass("subtitle", sizeVariant),
                i === step || i === hovered ? "text-foreground" : "text-muted-foreground",
              )}
              style={{ fontVariationSettings: i === step ? fontWeights.semibold : fontWeights.normal }}
            >
              {s.title}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The fluid-functionalism-icons skill, prompt to icon: a rendered film
 *  served by icons.fluidfunctionalism.com, so no drawing reaches the browser. It plays
 *  muted on a loop while in view, and holds its first frame for reduced
 *  motion. */
function FilmVideo({ ref, origin }: { ref: React.RefObject<HTMLVideoElement | null>; origin: string }) {
  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.25 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [ref]);
  return (
    <video
      ref={ref}
      src={`${origin}/icons/prompt-in-icon-out.mp4`}
      poster={`${origin}/icons/prompt-in-icon-out.jpg`}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label="An icon is asked for in a chat, drawn as six drafts, made in three corner styles, and lands in its card"
      className="absolute inset-0 size-full object-cover"
    />
  );
}

// ── The skill's rules ─────────────────────────────────────

// What the set and its skill give you, one short line each.
const SKILL_PRACTICES: { icon: string; title: string }[] = [
  { icon: "shapes", title: "Every icon stays consistent" },
  { icon: "pencil", title: "Crisp down to the pixel" },
  { icon: "rocket", title: "Ready to ship with your agent" },
  { icon: "sliders-horizontal", title: "Any stroke from 1 to 2" },
  { icon: "scaling", title: "Any size from 12 to 48" },
  { icon: "refresh", title: "Free skill updates" },
];

/** What the set and its skill give you, six cards on the library's Card. */
export function SkillRules() {
  const icons = useAllIcons();
  // The library's own Card, as a separated, outlined grid: 2 or 3 columns
  // by the width the section has, 1 only where two would not fit a line of
  // text (CardGroup takes a column count, not
  // breakpoints).
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setColumns(w < 300 ? 1 : w < 896 ? 2 : 3);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="md:col-span-2">
      <CardGroup columns={columns} border="outlined" separated orientation="inline">
        {SKILL_PRACTICES.map(({ icon, title }) => (
          // A row each: the rule's icon and its name, no description.
          <Card key={title}>
            <CardMedia icon={icons[icon]} accent />
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </CardGroup>
    </div>
  );
}

/** The sections in page order, each a display heading and its tiles. A page
 *  adds its own in the slots: `hero` opens the page, `cornersEnd` and
 *  `sizesEnd` close those sections, `end` follows the last one. `fullSet`
 *  draws the specimen grid instead of the provider's icons. */
export function IconsSections({
  slots,
  keylineSlots = slots,
  fullSet,
  hero,
  cornersEnd,
  sizesEnd,
  end,
  specimen = true,
  specimenEmpty,
  headings = "display",
}: {
  slots: IconName[];
  /** The icons the keyline tile cycles, when not all of `slots`: the ones
   *  drawn as vectors, so its inspect view has an outline to show. */
  keylineSlots?: IconName[];
  fullSet?: Record<string, IconComponent>;
  hero?: ReactNode;
  cornersEnd?: ReactNode;
  sizesEnd?: ReactNode;
  end?: ReactNode;
  /** The whole-set tile, with its search: the icon site's, which has the
   *  whole set to show. The docs page leaves it out. */
  specimen?: boolean;
  /** What the whole-set tile says when its search finds nothing. */
  specimenEmpty?: (query: string) => ReactNode;
  /** "docs" sets the headings in the docs site's page-title style and
   *  the call-to-action buttons smaller. */
  headings?: "display" | "docs";
}) {
  return (
    <SectionsStyleContext.Provider value={headings}>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {hero}
      {/* Each section: its key visual, then a pair of real-UI tiles that
          show it at work, blue and dark alternating. */}
      <SectionHeading id="the-set" title="Icons that follow your product in every corner" />
      <CornersTile />
      <ToolbarTile />
      <SidebarTile />
      {cornersEnd}
      {/* A page that sets the stroke can set the text weight with it: the
          tiles below show icons and words thickening together. */}
      <SectionHeading title="Icons that match your boldness" />
      <WeightScope>
        <WeightsTile />
        <PosterTile />
        <MenuTile />
      </WeightScope>
      <SectionHeading title="One grid. Every gap measured" />
      <KeylineTile slots={keylineSlots} pixels />
      <SettingsTile />
      <ComposerTile />
      {specimen && <SpecimenTile slots={slots} icons={fullSet} empty={specimenEmpty} />}
      <SectionHeading title="Crisp at 12px. Calm at 48px" />
      <SizesTile />
      {sizesEnd}
      {end}
    </div>
    </SectionsStyleContext.Provider>
  );
}
