"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { motion } from "motion/react";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { spring } from "@/lib/springs";
import { useSizeVariant } from "@/lib/size-context";
import { Tooltip } from "@/registry/radix/tooltip";
import { ACCENT_VAR } from "@/lib/accent";

// ---------------------------------------------------------------------------
// Inspect overlay — a design-inspector layer for ComponentPreview. It sits
// over the whole preview *frame*: pixel rulers run along the top (above the
// Preview/Code + Inspect toggles) and left, fitting the frame's outer border.
// On hover it measures the deepest element under the cursor — crosshair guide
// lines at its box edges, a green box-model overlay (padding + flex/grid gaps),
// and an FF tooltip with the tag, selector, display, size, padding, and margin.
// Controls measure whole: hovering a button's label or icon row reads the
// button (its padding, its gap), with the label lending its type metrics.
// Only the content region captures the pointer, so the toggles stay clickable
// and the component underneath is frozen while you inspect it. Portalled
// menus/listboxes the demo holds open are inspectable like any in-frame
// element wherever they overlap the content region.
// ---------------------------------------------------------------------------

// The rulers, guides and bands follow the site accent (right panel >
// Accent). SVG attributes can't read var(), so the rulers set it as their
// CSS color and draw with currentColor.
const ACCENT = ACCENT_VAR;
const GREEN = "rgba(153, 255, 201, 0.35)"; // #99FFC9, subtle
const GREEN_LINE = "rgba(83, 214, 145, 0.9)";
// Near-black green for the strip labels — the mint fill reads as pale mint in
// light mode but a medium sea-green over dark surfaces, so a dark label keeps
// contrast in both.
const CONTENT_FILL = "color-mix(in oklab, var(--fluid-accent, #6B97FF) 20%, transparent)";
/** The ruler band under the target, as an opacity of the accent. */
const BAND_OPACITY = 0.16;

/** Space reserved at the top/left of the frame for the rulers. */
export const RULER_TOP = 18;
export const RULER_LEFT = 22;

interface Strip {
  left: number;
  top: number;
  width: number;
  height: number;
  label: string;
}

/** Raw, unformatted measurements of the inspected element — for consumers
 *  that render their own tooltip (e.g. the token readout on /docs/sizes). */
export interface InspectRaw {
  width: number;
  height: number;
  pt: number;
  pr: number;
  pb: number;
  pl: number;
  gap: number;
  /** Set only when the element directly wraps text. */
  fontSize: number | null;
}

interface Target {
  left: number;
  top: number;
  width: number;
  height: number;
  content: { left: number; top: number; width: number; height: number };
  padStrips: Strip[];
  gapStrips: Strip[];
  /** Headline: the data-slot name when present (e.g. "card-header"), else the
   *  raw tag (e.g. "SPAN"). */
  anchor: string;
  meta: string;
  padding: string;
  margin: string;
  gap: string | null;
  /** Type metrics — only set when the element directly wraps text. */
  font: {
    size: string; // "14px / 20px" (font-size / line-height)
    family: string; // first family name, e.g. "Inter"
    weight: string; // variable axes ("wght 550 · opsz 20") or CSS weight
    tracking: string; // letter-spacing
    color: string; // resolved text color as hex
  } | null;
  raw: InspectRaw;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Convert a computed `rgb()/rgba()` color to a #rrggbb hex string. */
function rgbToHex(rgb: string): string {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(rgb);
  if (!m) return rgb;
  const hex = (n: string) =>
    Math.round(parseFloat(n)).toString(16).padStart(2, "0");
  return `#${hex(m[1])}${hex(m[2])}${hex(m[3])}`;
}

/** Collapse a T R B L set into the shortest CSS shorthand. */
function boxShorthand(t: number, r: number, b: number, l: number): string {
  const R = Math.round;
  if (t === r && r === b && b === l) return `${R(t)}px`;
  if (t === b && l === r) return `${R(t)}px ${R(r)}px`;
  return `${R(t)}px ${R(r)}px ${R(b)}px ${R(l)}px`;
}

/** Whether the element directly wraps text (a title, label, paragraph). */
function wrapsText(el: Element): boolean {
  return Array.from(el.childNodes).some(
    (n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0
  );
}

// Interactive controls are measured whole. Hovering an anonymous inner part —
// a label span, the icon row, the painted background layer — snaps to the
// control, so a button reads as its own box rather than as the SPAN under
// the cursor. Parts that are designed boxes in their own right stay
// inspectable: replaced content (an icon's 16px), named slots, and anything
// that paints a border, background, or padding (a shortcut cap in a row).
const CONTROL_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "select",
  "textarea",
  "summary",
  ...[
    "button", "link", "tab", "option", "menuitem", "menuitemcheckbox",
    "menuitemradio", "checkbox", "radio", "switch", "combobox", "slider",
    "searchbox", "textbox", "spinbutton", "treeitem",
  ].map((role) => `[role="${role}"]`),
].join(",");

const REPLACED = new Set(["svg", "img", "video", "canvas", "picture", "iframe"]);

function isControl(el: Element): boolean {
  return el.matches(CONTROL_SELECTOR);
}

function isDesignedPart(el: Element): boolean {
  if (REPLACED.has(el.tagName.toLowerCase())) return true;
  // Decorative layers (a button's inset background) belong to the control.
  if (el.getAttribute("aria-hidden") === "true") return false;
  if (el.hasAttribute("data-slot")) return true;
  const cs = getComputedStyle(el);
  const px = (v: string) => parseFloat(v) || 0;
  if (px(cs.paddingTop) + px(cs.paddingRight) + px(cs.paddingBottom) + px(cs.paddingLeft) > 0) return true;
  if (px(cs.borderTopWidth) + px(cs.borderRightWidth) + px(cs.borderBottomWidth) + px(cs.borderLeftWidth) > 0) return true;
  if (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent") return true;
  return cs.backgroundImage !== "none";
}

/** The element to measure for a hit: the hit itself, or the control it is an
 *  anonymous part of. The climb never leaves the preview (`root`) and stops
 *  at a designed part on the way, which keeps a padded inner box its own. */
function snapToControl(hit: HTMLElement, root: Element): HTMLElement {
  // An icon is one designed unit: a hit on one of its paths measures the
  // outermost <svg> (the 16px the size ladder speaks of), not the path.
  let svg = (hit as unknown as SVGElement).ownerSVGElement;
  while (svg?.ownerSVGElement) svg = svg.ownerSVGElement;
  if (svg) hit = svg as unknown as HTMLElement;
  if (isControl(hit) || isDesignedPart(hit)) return hit;
  for (let n = hit.parentElement; n && n !== root && n !== document.body; n = n.parentElement) {
    if (isControl(n)) return n;
    if (isDesignedPart(n)) return hit;
  }
  return hit;
}

export function InspectOverlay({
  frameRef,
  contentRef,
  renderTooltip,
  rulers = true,
}: {
  frameRef: RefObject<HTMLElement | null>;
  contentRef: RefObject<HTMLElement | null>;
  /** Replaces the default tag/box/font tooltip with custom content built
   *  from the raw measurements — e.g. the token readout on /docs/sizes. */
  renderTooltip?: (raw: InspectRaw) => ReactNode;
  /** Draw the top/left pixel rulers. Off for full-bleed previews, where the
   *  demo reaches the frame edges and the rulers would draw over (or be
   *  masked by) its chrome — the crosshair, box model, and tooltip remain. */
  rulers?: boolean;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [capture, setCapture] = useState<Box | null>(null);
  const [comp, setComp] = useState<Box | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const rafRef = useRef(0);

  // Track the frame's interior size (for the ruler span) and where the content
  // region sits within it (so only that region captures the pointer).
  useEffect(() => {
    const frame = frameRef.current;
    const content = contentRef.current;
    if (!frame || !content) return;
    const measure = () => {
      const fRect = frame.getBoundingClientRect();
      const iLeft = fRect.left + frame.clientLeft;
      const iTop = fRect.top + frame.clientTop;
      const cRect = content.getBoundingClientRect();
      setSize({ w: frame.clientWidth, h: frame.clientHeight });
      setCapture({
        left: cRect.left - iLeft,
        top: cRect.top - iTop,
        width: cRect.width,
        height: cRect.height,
      });
      // The rendered component (the content region's first child) anchors the
      // ruler's 0,0 and defines where numbers show vs. where the ruler dims.
      const compEl = content.firstElementChild as HTMLElement | null;
      const rRect = compEl ? compEl.getBoundingClientRect() : cRect;
      setComp({
        left: rRect.left - iLeft,
        top: rRect.top - iTop,
        width: rRect.width,
        height: rRect.height,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(frame);
    ro.observe(content);
    const compEl = content.firstElementChild;
    if (compEl) ro.observe(compEl);
    return () => ro.disconnect();
  }, [frameRef, contentRef]);

  // The element currently being measured, so a re-layout (e.g. the S size
  // toggle) can refresh its numbers in place even if it slid out from under
  // the frozen cursor.
  const lastElRef = useRef<HTMLElement | null>(null);
  // The part under the cursor inside it (a label span), for type metrics.
  const lastPartRef = useRef<HTMLElement | null>(null);
  const livePart = useCallback((el: HTMLElement) => {
    const part = lastPartRef.current;
    return part && part.isConnected && el.contains(part) ? part : el;
  }, []);
  // Re-measure when the inspected element itself resizes — a demo-local step
  // toggle re-lays-out the content without any site-level signal, and the
  // cursor may be parked (keyboard-driven toggle) with no mousemove coming.
  const measureElRef = useRef<(el: HTMLElement, part?: HTMLElement) => void>(() => {});
  const targetRoRef = useRef<ResizeObserver | null>(null);
  const getTargetRo = useCallback(() => {
    if (targetRoRef.current === null && typeof ResizeObserver !== "undefined") {
      targetRoRef.current = new ResizeObserver(() =>
        requestAnimationFrame(() => {
          const el = lastElRef.current;
          if (el && el.isConnected) measureElRef.current(el, livePart(el));
        })
      );
    }
    return targetRoRef.current;
  }, [livePart]);

  const measureEl = useCallback(
    (el: HTMLElement, part: HTMLElement = el) => {
      const frame = frameRef.current;
      if (!frame) return;
      const fRect = frame.getBoundingClientRect();
      const iLeft = fRect.left + frame.clientLeft;
      const iTop = fRect.top + frame.clientTop;
      if (lastElRef.current !== el) {
        targetRoRef.current?.disconnect();
        getTargetRo()?.observe(el);
      }
      lastElRef.current = el;
      lastPartRef.current = part;

      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const pt = parseFloat(cs.paddingTop) || 0;
      const pr = parseFloat(cs.paddingRight) || 0;
      const pb = parseFloat(cs.paddingBottom) || 0;
      const pl = parseFloat(cs.paddingLeft) || 0;
      const mt = parseFloat(cs.marginTop) || 0;
      const mr = parseFloat(cs.marginRight) || 0;
      const mb = parseFloat(cs.marginBottom) || 0;
      const ml = parseFloat(cs.marginLeft) || 0;

      const left = r.left - iLeft;
      const top = r.top - iTop;
      const width = r.width;
      const height = r.height;

      const padStrips: Strip[] = [];
      if (pt > 0) padStrips.push({ left, top, width, height: pt, label: String(Math.round(pt)) });
      if (pb > 0) padStrips.push({ left, top: top + height - pb, width, height: pb, label: String(Math.round(pb)) });
      if (pl > 0) padStrips.push({ left, top: top + pt, width: pl, height: height - pt - pb, label: String(Math.round(pl)) });
      if (pr > 0) padStrips.push({ left: left + width - pr, top: top + pt, width: pr, height: height - pt - pb, label: String(Math.round(pr)) });

      // The gap the hovered part sits in: a snapped control may hold only a
      // layout row (a button's icon + label), so the strips come from the
      // nearest flex/grid container on the way up from the part.
      let gapHost: HTMLElement = el;
      let gapCs = cs;
      for (let n: HTMLElement | null = part; n && n !== el; n = n.parentElement) {
        const ncs = getComputedStyle(n);
        if ((ncs.display.includes("flex") || ncs.display.includes("grid")) && n.children.length > 1) {
          gapHost = n;
          gapCs = ncs;
          break;
        }
      }
      const gapStrips: Strip[] = [];
      const isFlex = gapCs.display.includes("flex") || gapCs.display.includes("grid");
      if (isFlex) {
        const kids = Array.from(gapHost.children).map((k) => k.getBoundingClientRect());
        for (let i = 0; i < kids.length - 1; i++) {
          const a = kids[i];
          const b = kids[i + 1];
          const hGap = b.left - a.right;
          const vGap = b.top - a.bottom;
          if (hGap > 1) {
            gapStrips.push({
              left: a.right - iLeft,
              top: Math.min(a.top, b.top) - iTop,
              width: hGap,
              height: Math.max(a.height, b.height),
              label: String(Math.round(hGap)),
            });
          } else if (vGap > 1) {
            gapStrips.push({
              left: Math.min(a.left, b.left) - iLeft,
              top: a.bottom - iTop,
              width: Math.max(a.width, b.width),
              height: vGap,
              label: String(Math.round(vGap)),
            });
          }
        }
      }

      const tag = el.tagName.toLowerCase();
      const slot = el.getAttribute("data-slot");
      // Lead with the semantic part name when there is one; fall back to the
      // raw tag otherwise.
      const anchor = slot ?? el.tagName;

      const flexDir = cs.display.includes("flex")
        ? ` ${cs.flexDirection.startsWith("column") ? "col" : "row"}`
        : "";
      // The tag leads the meta line only when the anchor is a slot name —
      // otherwise the anchor already *is* the tag, so listing it again repeats.
      const meta = `${slot ? `${tag} · ` : ""}${cs.display}${flexDir} · ${Math.round(width)} × ${Math.round(height)}`;

      const gapVal = Math.max(parseFloat(gapCs.columnGap) || 0, parseFloat(gapCs.rowGap) || 0);

      // Type metrics come from the hovered part when it is the text itself (a
      // snapped button's label), else from the element when it directly wraps
      // text — never from a layout container that merely inherits a font.
      const textEl = wrapsText(part) ? part : wrapsText(el) ? el : null;
      const tcs = textEl === el ? cs : textEl ? getComputedStyle(textEl) : null;
      let font: Target["font"] = null;
      if (tcs) {
        const sizePx = Math.round(parseFloat(tcs.fontSize));
        const lh =
          tcs.lineHeight === "normal"
            ? "normal"
            : `${Math.round(parseFloat(tcs.lineHeight))}px`;
        const family = tcs.fontFamily
          .split(",")[0]
          .replace(/["']/g, "")
          .trim();
        const tracking =
          tcs.letterSpacing === "normal" || tcs.letterSpacing === "0px"
            ? "0"
            : tcs.letterSpacing;
        // FF drives weight through variable-font axes, so the CSS font-weight
        // reads a flat 400 — surface the axes (wght/opsz) when present.
        const fvs = tcs.fontVariationSettings;
        let weight = tcs.fontWeight;
        if (fvs && fvs !== "normal") {
          const wght = /wght["'\s]+([\d.]+)/.exec(fvs)?.[1];
          const opsz = /opsz["'\s]+([\d.]+)/.exec(fvs)?.[1];
          const parts = [
            wght ? `wght ${wght}` : null,
            opsz ? `opsz ${opsz}` : null,
          ].filter(Boolean);
          if (parts.length) weight = parts.join(" · ");
        }
        font = {
          size: `${sizePx}px / ${lh}`,
          family,
          weight,
          tracking,
          color: rgbToHex(tcs.color),
        };
      }

      const rawFontSize = tcs ? parseFloat(tcs.fontSize) : null;

      setTarget({
        left,
        top,
        width,
        height,
        raw: {
          width,
          height,
          pt,
          pr,
          pb,
          pl,
          gap: gapVal,
          fontSize: rawFontSize,
        },
        content: {
          left: left + pl,
          top: top + pt,
          width: Math.max(0, width - pl - pr),
          height: Math.max(0, height - pt - pb),
        },
        padStrips,
        gapStrips,
        anchor,
        meta,
        padding: boxShorthand(pt, pr, pb, pl),
        margin: boxShorthand(mt, mr, mb, ml),
        gap: isFlex && gapVal > 0 ? `${Math.round(gapVal)}px` : null,
        font,
      });
    },
    [frameRef]
  );

  const compute = useCallback(
    (clientX: number, clientY: number) => {
      const content = contentRef.current;
      if (!content) return;
      // Deepest element under the cursor that belongs to the component (skip
      // the overlay's own UI and the content wrapper itself). Portalled
      // popups the demo has open — menus, listboxes — live outside the
      // content subtree but are the demo's too, so anything inside one under
      // the cursor is inspectable as well (a dropdown held open through the
      // Inspect toggle can be measured item by item). Tooltips stay excluded:
      // role="tooltip" never matches, so the inspector can't chase its own
      // readout. Degenerate boxes — the invisible text-box-trim sizer spans
      // report ~0 height — measure as noise, so fall through to the next
      // element in the stack.
      const stack = document.elementsFromPoint(clientX, clientY);
      const el = stack.find((e) => {
        const inContent = content.contains(e) && e !== content;
        if (!inContent) {
          // Portalled popups are only inspectable when THIS demo owns them:
          // the popup must be labelled by (aria-labelledby) or controlled
          // from (aria-controls) a trigger inside this preview's content.
          // A menu opened by site chrome or an adjacent preview fails both
          // checks and stays out of scope.
          const popup = e.closest('[role="menu"],[role="listbox"]');
          if (!popup) return false;
          const labelId = popup.getAttribute("aria-labelledby");
          const labelledFromHere =
            !!labelId &&
            !!document.getElementById(labelId) &&
            content.contains(document.getElementById(labelId));
          const controlledFromHere =
            !!popup.id && !!content.querySelector(`[aria-controls="${CSS.escape(popup.id)}"]`);
          if (!labelledFromHere && !controlledFromHere) return false;
        }
        if (e.closest("[data-inspect-ui]")) return false;
        const r = e.getBoundingClientRect();
        return r.width >= 1 && r.height >= 1;
      }) as HTMLElement | undefined;

      if (!el) {
        lastElRef.current = null;
        lastPartRef.current = null;
        setTarget(null);
        return;
      }
      measureEl(snapToControl(el, content), el);
    },
    [contentRef, measureEl]
  );

  // Last cursor position over the capture region, so measurements can refresh
  // without the cursor moving (e.g. the S size toggle re-laying-out the demo).
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  const onMove = useCallback(
    (e: React.MouseEvent) => {
      const { clientX, clientY } = e;
      lastPos.current = { x: clientX, y: clientY };
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => compute(clientX, clientY));
    },
    [compute]
  );

  // Keep the observer callback pointed at the latest measureEl.
  measureElRef.current = measureEl;

  const clear = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    lastPos.current = null;
    lastElRef.current = null;
    lastPartRef.current = null;
    targetRoRef.current?.disconnect();
    setTarget(null);
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      targetRoRef.current?.disconnect();
      targetRoRef.current = null;
    },
    []
  );

  // Re-measure in place when the size step flips: the demo re-lays-out without
  // a mousemove, so the inspected element's numbers go stale. Prefer refreshing
  // the element itself (it usually slides out from under the frozen cursor when
  // the page above it reflows); fall back to whatever is under the cursor now.
  // Double-rAF lets the new layout settle first.
  const sizeVariant = useSizeVariant();
  useEffect(() => {
    if (!lastElRef.current && !lastPos.current) return;
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = lastElRef.current;
        if (el && el.isConnected) measureEl(el, livePart(el));
        else if (lastPos.current) compute(lastPos.current.x, lastPos.current.y);
      })
    );
    return () => cancelAnimationFrame(id);
  }, [sizeVariant, compute, measureEl, livePart]);

  const { w, h } = size;
  // The rulers overlay the content instead of reserving a gutter, so the demo
  // never shifts when Inspect toggles. Each ruler occupies the first strip of
  // the content region: the top ruler over [capTop, topStripEnd], the left
  // ruler over [capLeft, leftStripEnd]. The top ruler's ticks still tuck up
  // under the fixed header (masked by its z-40 background). The strip ends are
  // where the other ruler's band starts — used to clear the shared corner.
  const capTop = capture?.top ?? 0;
  const capLeft = capture?.left ?? 0;
  const topStripEnd = capTop + RULER_TOP;
  const leftStripEnd = capLeft + RULER_LEFT;

  // Ruler grid: ticks every 8px anchored at the component's 0,0. Numbers show
  // only at 8px multiples that fall inside the component; ticks continue over
  // the surrounding background at low contrast, without numbers.
  const STEP = 8;
  const LABEL_STEP = 32;
  const { xTicks, yTicks } = useMemo(() => {
    const make = (origin: number, extent: number, total: number) => {
      const out: { pos: number; value: number; inComp: boolean; labeled: boolean }[] = [];
      if (!comp || total <= 0) return out;
      const startK = Math.ceil((0 - origin) / STEP);
      const endK = Math.floor((total - origin) / STEP);
      for (let k = startK; k <= endK; k++) {
        const pos = origin + k * STEP;
        const value = k * STEP;
        const inComp = value >= 0 && value <= extent + 0.5;
        out.push({ pos, value, inComp, labeled: inComp && value % LABEL_STEP === 0 });
      }
      return out;
    };
    return {
      xTicks: make(comp?.left ?? 0, comp?.width ?? 0, w),
      yTicks: make(comp?.top ?? 0, comp?.height ?? 0, h),
    };
  }, [comp, w, h]);

  return (
    <>
    {/* Ruler layer — BELOW the demo content (z-10): an opaque demo masks the
        ticks and numbers, and portalled popups cover them too — only the
        crosshair layer below rides above those. Full-bleed previews opt out
        of rulers entirely with `rulers={false}`. */}
    {rulers && (
    <motion.div
      data-inspect-ui
      className="absolute inset-0 z-10 pointer-events-none overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: spring.moderate.exit }}
      transition={spring.moderate}
    >
      {/* Top ruler — sits in the gutter just below the header. The ticks run up
          past the top of the gutter (negative y) so they tuck under the opaque
          header (z-40); the numbers sit below the ticks with ~2px of breathing
          room above them. overflow:visible lets the ticks bleed under. */}
      <motion.div
        className="absolute inset-0"
        initial={{ y: -4 }}
        animate={{ y: 0 }}
        exit={{ y: -4, transition: spring.moderate.exit }}
        transition={spring.moderate}
      >
        <svg width={w} height={RULER_TOP} className="absolute left-0" style={{ top: capTop, overflow: "visible", color: ACCENT }}>
          {target && <rect x={Math.max(target.left, leftStripEnd)} y={0} width={target.width - Math.max(0, leftStripEnd - target.left)} height={RULER_TOP} fill="currentColor" fillOpacity={BAND_OPACITY} />}
          {xTicks.filter((t) => t.pos >= leftStripEnd).map((t, i) => (
            <line key={i} x1={t.pos} y1={-6} x2={t.pos} y2={6} stroke="currentColor" strokeWidth={1} opacity={t.inComp ? (t.labeled ? 0.9 : 0.45) : 0.16} />
          ))}
          {xTicks.filter((t) => t.labeled && t.pos >= leftStripEnd).map((t, i) => (
            <text key={`l${i}`} x={t.pos} y={16} fontSize={9} fill="currentColor" fontFamily="monospace" textAnchor="middle">
              {t.value}
            </text>
          ))}
        </svg>
      </motion.div>

      {/* Left ruler — ticks sit on the outer (left) edge; the rotated numbers
          sit on the inner (right) edge next to the content, mirroring the top
          ruler where the numbers face the content. */}
      <motion.div
        className="absolute inset-0"
        initial={{ x: -4 }}
        animate={{ x: 0 }}
        exit={{ x: -4, transition: spring.moderate.exit }}
        transition={spring.moderate}
      >
        <svg width={RULER_LEFT} height={h} className="absolute top-0" style={{ left: capLeft, overflow: "visible", color: ACCENT }}>
          {target && <rect x={0} y={Math.max(target.top, topStripEnd)} width={RULER_LEFT} height={target.height - Math.max(0, topStripEnd - target.top)} fill="currentColor" fillOpacity={BAND_OPACITY} />}
          {yTicks.filter((t) => t.pos >= topStripEnd).map((t, i) => (
            <line key={i} x1={0} y1={t.pos} x2={6} y2={t.pos} stroke="currentColor" strokeWidth={1} opacity={t.inComp ? (t.labeled ? 0.9 : 0.45) : 0.16} />
          ))}
          {yTicks.filter((t) => t.labeled && t.pos >= topStripEnd).map((t, i) => (
            <text
              key={`l${i}`}
              x={16}
              y={t.pos}
              fontSize={9}
              fill="currentColor"
              fontFamily="monospace"
              textAnchor="middle"
              dominantBaseline="middle"
              transform={`rotate(-90 16 ${t.pos})`}
            >
              {t.value}
            </text>
          ))}
        </svg>
      </motion.div>
    </motion.div>
    )}

    {/* Crosshair layer — ABOVE portalled popups (z-[60] vs their z-50): a
        dropdown held open through the Inspect toggle gets the hover guides
        and box-model strips drawn over it, not clipped under it. The preview
        header sits higher (z-[70]) so guides still tuck under its opaque
        background, and the info tooltip clears the header at z-[80]. */}
    <motion.div
      data-inspect-ui
      className="absolute inset-0 z-(--z-popover) pointer-events-none overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: spring.moderate.exit }}
      transition={spring.moderate}
    >
      {/* Pointer-capturing region — only over the content, so the header
          toggles stay clickable and the component underneath is frozen. */}
      {capture && (
        <div
          className="absolute pointer-events-auto cursor-crosshair"
          style={{ left: capture.left, top: capture.top, width: capture.width, height: capture.height }}
          onMouseMove={onMove}
          onMouseLeave={clear}
        />
      )}

      {/* Box-model overlay for the hovered element. */}
      {target && (
        <>
          <div
            className="absolute"
            style={{
              left: target.content.left,
              top: target.content.top,
              width: target.content.width,
              height: target.content.height,
              background: CONTENT_FILL,
            }}
          />
          {target.padStrips.map((s, i) => (
            <div
              key={`p${i}`}
              className="absolute flex items-center justify-center"
              style={{ left: s.left, top: s.top, width: s.width, height: s.height, background: GREEN }}
            >
              <span className="text-[9px] font-mono leading-none text-foreground" style={{ fontVariationSettings: fontWeights.semibold }}>
                {s.label}
              </span>
            </div>
          ))}
          {target.gapStrips.map((s, i) => (
            <div
              key={`g${i}`}
              className="absolute flex items-center justify-center"
              style={{ left: s.left, top: s.top, width: s.width, height: s.height, background: GREEN, outline: `1px dashed ${GREEN_LINE}`, outlineOffset: -1 }}
            >
              <span className="text-[9px] font-mono leading-none text-foreground" style={{ fontVariationSettings: fontWeights.semibold }}>
                {s.label}
              </span>
            </div>
          ))}
          {/* Crosshair guides at the four box edges */}
          {[target.left, target.left + target.width].map((x, i) => (
            <div key={`vx${i}`} className="absolute top-0 bottom-0" style={{ left: x, width: 1, background: ACCENT, opacity: 0.55 }} />
          ))}
          {[target.top, target.top + target.height].map((y, i) => (
            <div key={`hy${i}`} className="absolute left-0 right-0" style={{ top: y, height: 1, background: ACCENT, opacity: 0.55 }} />
          ))}
        </>
      )}

      {/* Info tooltip — the FF Tooltip, anchored to the hovered element. */}
      {target && (
        <Tooltip
          forceOpen
          side="top"
          sideOffset={8}
          content={
            renderTooltip ? (
              renderTooltip(target.raw)
            ) : (
            <div className="font-mono text-[11px] leading-4 normal-case tracking-normal">
              <div style={{ fontVariationSettings: fontWeights.semibold }}>
                {target.anchor}
              </div>
              <div>{target.meta}</div>
              <div>
                padding {target.padding} · margin {target.margin}
              </div>
              {target.gap && <div>gap {target.gap}</div>}
              {target.font && (
                <>
                  <div>font {target.font.size}</div>
                  <div>
                    {target.font.family} · {target.font.weight}
                  </div>
                  <div>
                    tracking {target.font.tracking} · {target.font.color}
                  </div>
                </>
              )}
            </div>
            )
          }
          className="!px-3.5 !py-4 max-w-[240px]"
          // The portalled tooltip must clear the preview header (z-[70]).
          contentClassName="z-[80]"
        >
          <div
            className="absolute"
            style={{ left: target.left, top: target.top, width: Math.max(1, target.width), height: Math.max(1, target.height) }}
          />
        </Tooltip>
      )}
    </motion.div>
    </>
  );
}
