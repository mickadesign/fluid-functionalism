"use client";

// The settings as one sentence, word for word the install prompt's first
// line: each value is a word that opens its menu, with its key after it.

import {
  Fragment,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { animate, useReducedMotion } from "motion/react";
import { spring } from "@/registry/default/lib/springs";
import { fontWeights } from "@/registry/default/lib/font-weight";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "@/components/flavored/select";
import { useShape, useShapeContext, type ShapeVariant } from "@/lib/shape-context";
import { useSizeContext, type SizeVariant } from "@/lib/size-context";
import { useThemeContext, type Theme } from "@/registry/default/lib/theme-context";
import {
  useIconLibrary,
  iconLibraryOrder,
  iconLibraryLabels,
  type IconLibrary,
} from "@/lib/docs/icon-playground";
import { cn } from "@/lib/utils";
import { KeyCap } from "@/lib/key-cap";
import { inKeyboardScope } from "@/lib/keyboard-scope";
import { useFluidHover } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { Tooltip, TooltipGroup } from "@/registry/radix/tooltip";
import { useBase, type Base } from "@/lib/base-context";
import { StarterPromptButton } from "@/app/components/starter-install";
import { ColorPickerPopover } from "@/registry/default/color-picker";
import { accentHexOf, accentSwatches, useAccent } from "@/lib/docs/accent";
import { LOW_ACCENT_CONTRAST, accentLabel, contrastRatio } from "@/lib/accent";
import { useHeadingFont, headingFontLabel, headingWeightLabel, HeadingWeightSelect } from "@/lib/docs/heading-font";
import { HOVER_MODE_LABELS, useHoverModeSetting } from "@/lib/docs/hover-mode";
import {
  DEFAULT_HEADING_FONT,
  DEFAULT_SETTINGS,
  HOVER_MODES,
  type HeadingFont,
  type HoverMode,
} from "@/lib/docs/site-settings";

/** The heading font select's action row: opens the Google Fonts picker. */
const BROWSE = "__browse";

/** The page background on each theme, as globals.css's --surface-1. Read
 *  as constants, not off the screen: the accent flips shade the moment the
 *  theme does, while the painted background is still crossfading, and a
 *  read mid-fade paired the new shade with a half-changed page. */
const PAGE_BG = { light: "#FAFAFA", dark: "#171717" };

/** Warns under the settings when a custom color nearly vanishes against
 *  the page: focus rings are 1px of the accent. Worded and styled like a
 *  field's error caption, after the Banner's warning glyph. */
export function AccentContrastNote({ hex, dark }: { hex: string; dark: boolean }) {
  if (contrastRatio(hex, PAGE_BG[dark ? "dark" : "light"]) >= LOW_ACCENT_CONTRAST) return null;
  return (
    <p className="flex items-start gap-1.5 py-2 text-site-caption text-destructive">
      {/* Banner's filled warning triangle, its mark cut out in the page
          color; one caption line tall, centered on the first line. */}
      <svg width={14} height={14} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mt-px shrink-0">
        <path
          d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <path
          d="M12 9.5v3.5M12 17h.01"
          className="stroke-background"
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Low contrast: Accent color will be hard to see
    </p>
  );
}

/** A value word's trigger: one line of the sentence tall (24px in its 28px
 *  line), 4px of fill either side of the text, no chevron. The fill on
 *  hover is the sentence's fluid hover, so the trigger's own goes. A Radix
 *  select has no label until it mounts (its item hands it over), so its
 *  empty value prints the Word's `text` until then: the server's HTML reads
 *  whole, and nothing rewraps as the labels land. */
const WORD =
  "h-6 min-w-0 w-auto gap-1 px-1 text-site-body hover:bg-transparent [&>svg]:hidden [&_span:empty]:before:content-[var(--word-text)]";

// ---------------------------------------------------------------------------
// Layout changes: a value of another length rewraps the sentence. Every
// word is measured before and after, and slides from where it was (FLIP) on
// the moderate spring. A MutationObserver catches the change whatever made
// it (a pick, a shortcut key, the select filling in its label a commit
// later), before the browser paints it.
// ---------------------------------------------------------------------------

type Spot = { x: number; y: number; value: string | undefined; changed: boolean };

function useSentenceFlip(rootRef: RefObject<HTMLElement | null>, reduceMotion: boolean) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // Positions in the root's own pixels, without each word's in-flight
    // slide: offset by the root's scale where /demo shrinks the stage.
    const read = () => {
      const box = root.getBoundingClientRect();
      const scale = root.offsetWidth ? box.width / root.offsetWidth : 1;
      const spots = new Map<string, Spot & { el: HTMLElement; tx: number; ty: number }>();
      for (const el of root.querySelectorAll<HTMLElement>("[data-flip]")) {
        const r = el.getBoundingClientRect();
        const t = getComputedStyle(el).transform;
        const m = t && t !== "none" ? new DOMMatrixReadOnly(t) : null;
        const tx = m?.m41 ?? 0;
        const ty = m?.m42 ?? 0;
        spots.set(el.dataset.flip!, {
          el,
          tx,
          ty,
          x: (r.left - box.left) / scale - tx,
          y: (r.top - box.top) / scale - ty,
          value: el.dataset.flipValue,
          changed: el.dataset.changed !== undefined,
        });
      }
      return spots;
    };
    let spots: Map<string, Spot> = read();
    const fade = { duration: spring.moderate.duration, ease: "linear" } as const;
    const play = () => {
      const next = read();
      // Only a change of setting plays: a value, a word coming or going.
      // Anything else (the key caps mounting, a highlight) just remeasures.
      const settingChanged =
        next.size !== spots.size ||
        [...next].some(([id, now]) => {
          const before = spots.get(id);
          return !before || before.value !== now.value || before.changed !== now.changed;
        });
      if (!settingChanged) {
        spots = next;
        return;
      }
      for (const [id, now] of next) {
        const before = spots.get(id);
        if (!before) {
          // A word that wasn't there (the heading weight): fades in place.
          animate(now.el, { opacity: [0, 1] }, fade);
          continue;
        }
        // Where it shows now (its old place plus any slide still running)
        // to where it sits: the slide picks up from there.
        const dx = before.x + now.tx - now.x;
        const dy = before.y + now.ty - now.y;
        if (!reduceMotion && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) {
          animate(now.el, { x: [dx, 0], y: [dy, 0] }, spring.moderate);
        }
        // The word whose value changed comes in through a touch of blur.
        if (before.value !== now.value) {
          animate(
            now.el,
            reduceMotion
              ? { opacity: [0, 1] }
              : { opacity: [0, 1], filter: ["blur(2px)", "blur(0px)"] },
            fade
          );
        }
      }
      spots = next;
    };
    const mutations = new MutationObserver(play);
    mutations.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-flip-value", "data-changed"],
    });
    // A wider or narrower panel rewraps without animating: just remeasure.
    const resize = new ResizeObserver(() => {
      spots = read();
    });
    resize.observe(root);
    return () => {
      mutations.disconnect();
      resize.disconnect();
    };
  }, [rootRef, reduceMotion]);
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

const HoverContext = createContext<((index: number, el: HTMLElement | null) => void) | null>(null);
const MenuOpenContext = createContext(false);

/** Plain words of the sentence, each its own box so it can slide. */
function Text({ id, className, children }: { id: string; className?: string; children: string }) {
  return (
    <>
      {children.split(" ").map((word, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span data-flip={`${id}.${i}`} className={cn("relative inline-block", className)}>
            {word}
          </span>
        </Fragment>
      ))}
    </>
  );
}

/** A setting's key cap, pressed: down 2px a side on its 18px. */
const KEY_PRESS = 0.85;

/** A value of the sentence: its control, named by its tooltip (the
 *  setting's name), then the key that cycles it. Heavier once it differs
 *  from what a first visit sees. */
function Word({
  id,
  hoverIndex,
  label,
  shortcut,
  value,
  text,
  changed = false,
  children,
}: {
  id: string;
  hoverIndex: number;
  label: string;
  shortcut?: string;
  value?: string;
  /** The value as its trigger shows it, for a select still without it. */
  text?: string;
  changed?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const register = useContext(HoverContext);
  const menuOpen = useContext(MenuOpenContext);
  // The control's trigger: the highlight sits on it, and it holds the key
  // cap. Read again whenever the control's content changes, not only on
  // mount: a flavored Select swaps its implementation when the Primitive
  // changes, and the button it renders is a new one.
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    const read = () => setTrigger(host.querySelector("button"));
    read();
    const observer = new MutationObserver(read);
    observer.observe(host, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!register || !trigger) return;
    register(hoverIndex, trigger);
    return () => register(hoverIndex, null);
  }, [register, hoverIndex, trigger]);
  // Pressing the key presses its cap, like the settings toast: down, held 80ms,
  // then back on the fast spring. Only for a key the shortcut acted on
  // (it marks those with preventDefault), so typing in a field never does.
  const keyRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!shortcut) return;
    let release: ReturnType<typeof setTimeout> | undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      // Keys typed in a preview belong to the component in it.
      if (inKeyboardScope(e.target)) return;
      if (!e.defaultPrevented || e.key.toLowerCase() !== shortcut.toLowerCase()) return;
      const key = keyRef.current;
      if (!key) return;
      clearTimeout(release);
      animate(key, { scale: KEY_PRESS }, spring.fast);
      release = setTimeout(() => animate(key, { scale: 1 }, spring.fast), 80);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(release);
    };
  }, [shortcut]);
  const cap = (className?: string) => (
    <KeyCap
      ref={keyRef}
      aria-hidden
      className={cn("normal-case pointer-coarse:hidden", className)}
      style={{ fontVariationSettings: fontWeights.normal }}
    >
      {shortcut}
    </KeyCap>
  );
  return (
    <Tooltip
      content={label}
      // The bubble sits over the line above: the pointer passes through it.
      hoverable={false}
      // A menu open on a word has the pointer's attention.
      forceOpen={menuOpen ? false : undefined}
    >
      <span
        ref={ref}
        data-flip={id}
        data-flip-value={value}
        data-changed={changed || undefined}
        // -mx-0.5: the fill reaches 4px past the text, but the text keeps
        // close to a plain space from its neighbors.
        className="relative -mx-0.5 inline-flex align-baseline"
        style={
          {
            fontVariationSettings: changed ? fontWeights.semibold : fontWeights.normal,
            "--word-text": text === undefined ? undefined : JSON.stringify(text),
          } as CSSProperties
        }
      >
        {children}
        {/* The key sits in the trigger, after the value, so it reads as
            part of the control and the hover fill takes it in. Hidden from
            the control's name, and on touch screens: no keyboard there.
            Until the trigger is found (the server's HTML, and the page
            before it hydrates) the key sits right after it, on the same
            pixels: the trigger's 4px end padding stands in for its gap (its
            1px clear border taken back), the key's margin for the padding
            and border. The sentence paints with its final line breaks
            instead of rewrapping as the keys land. */}
        {shortcut && (trigger ? createPortal(cap(), trigger) : cap("-ml-px mr-[5px] self-center"))}
      </span>
    </Tooltip>
  );
}

export function SettingsSentence({
  inset = true,
  credit,
  className,
}: {
  inset?: boolean;
  /** The credit line, under the copy button when the host shows it here. */
  credit?: ReactNode;
  /** Space above the sentence, which the host sets to match the 24px
   *  between its last line and the copy button. */
  className?: string;
}) {
  const { theme, setTheme } = useThemeContext();
  const { shape, setShape } = useShapeContext();
  const { size, setSize } = useSizeContext();
  const { iconLibrary, setIconLibrary } = useIconLibrary();
  const { base, setBase } = useBase();
  const { font, fonts, custom, weight, setFont, browse } = useHeadingFont();
  const accent = useAccent();
  const { mode: hoverMode, setMode: setHoverMode } = useHoverModeSetting();
  const reduceMotion = useReducedMotion() ?? false;
  const shapeClasses = useShape();

  const rootRef = useRef<HTMLDivElement>(null);
  useSentenceFlip(rootRef, reduceMotion);

  const sentenceRef = useRef<HTMLDivElement>(null);
  const hover = useFluidHover(sentenceRef, { axis: "xy" });
  const { registerItem: registerHover, handlers: hoverHandlers } = hover;
  // While a word's menu is open the highlight goes out and stays out: the
  // pointer crosses the sentence on its way to the menu.
  const [menuOpen, setMenuOpen] = useState(false);
  // Watched from the root: the sentence itself mounts a commit later, inside
  // the tooltip group. Nodes coming and going count too: picking a Primitive
  // swaps every trigger, the open one included, without it ever closing.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const sync = () => setMenuOpen(!!root.querySelector('[aria-expanded="true"]'));
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-expanded"] });
    sync();
    return () => observer.disconnect();
  }, []);
  const { onMouseLeave: putOut, onMouseEnter: fadeInNext } = hoverHandlers;
  useEffect(() => {
    if (!menuOpen) return;
    putOut();
    fadeInNext();
  }, [menuOpen, putOut, fadeInNext]);

  const accentChanged = accent.custom !== null || accent.preset !== DEFAULT_SETTINGS.accent;
  const changed = {
    theme: theme !== DEFAULT_SETTINGS.theme,
    accent: accentChanged,
    font: font !== DEFAULT_HEADING_FONT,
    shape: shape !== DEFAULT_SETTINGS.shape,
    size: size !== DEFAULT_SETTINGS.size,
    icons: iconLibrary !== DEFAULT_SETTINGS.icons,
    hover: hoverMode !== "fluid",
    base: base !== DEFAULT_SETTINGS.base,
  };

  const themeOptions: { label: string; value: Theme }[] = [
    { label: "System", value: "system" },
    { label: "Light", value: "light" },
    { label: "Dark", value: "dark" },
  ];
  const shapeOptions: { label: string; value: ShapeVariant }[] = [
    { label: "Sharp", value: "sharp" },
    { label: "Rounded", value: "rounded" },
    { label: "Pill", value: "pill" },
  ];
  const sizeOptions: { label: string; value: SizeVariant }[] = [
    { label: "Default", value: "default" },
    { label: "Compact", value: "compact" },
  ];
  const baseOptions: { label: string; value: Base }[] = [
    { label: "Radix", value: "radix" },
    { label: "Base UI", value: "base" },
  ];
  const textOf = <V extends string>(options: { label: string; value: V }[], value: V) =>
    options.find((o) => o.value === value)?.label;
  const customWeight = font === "custom" && custom;

  return (
    <div ref={rootRef} className={cn("flex flex-col gap-2", className)}>
      <MenuOpenContext.Provider value={menuOpen}>
      <HoverContext.Provider value={registerHover}>
      <TooltipGroup>
      {/* A div, not a p: the selects bring their own divs. 28px lines hold
          the 24px word fills 4px apart. */}
      <div
        ref={sentenceRef}
        className={cn("relative text-site-body leading-7 text-muted-foreground", inset && "px-2")}
        {...hoverHandlers}
        onMouseMove={menuOpen ? undefined : hoverHandlers.onMouseMove}
      >
        <FluidHoverHighlight hover={hover} className={shapeClasses.input} />
        {/* Word for word the install prompt's first line (starterSentence
            in lib/docs/install-prompt.ts): change one, change the other. */}
        <Text id="a">Start a new React app with a</Text>{" "}
        <Word id="theme" hoverIndex={0} label="Theme" shortcut="T" value={theme} text={textOf(themeOptions, theme)} changed={changed.theme}>
          <Select value={theme} onValueChange={(v) => setTheme(v as Theme)}>
            <SelectTrigger variant="borderless" className={cn(WORD, "lowercase")} aria-label="Theme" />
            <SelectContent>
              {themeOptions.map((o, i) => (
                <SelectItem key={o.value} value={o.value} index={i}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Word>{" "}
        <Text id="b">theme,</Text>{" "}
        <Word
          id="accent"
          hoverIndex={1}
          label="Accent"
          shortcut="A"
          value={accent.custom ?? accent.preset}
          changed={changed.accent}
        >
          {/* The color first, as a small dot, then its name (or hex). */}
          <ColorPickerPopover
            value={accent.hex}
            onValueChange={(_, parsed) => accent.setColor(accentHexOf(parsed))}
            swatches={accentSwatches(accent.dark)}
            triggerLabel={accent.custom ? accentLabel(accent.preset, accent.custom) : accentLabel(accent.preset, null).toLowerCase()}
            triggerLabelPosition="right"
            triggerShowValue={false}
            triggerClassName={cn(
              "h-6 min-w-0 gap-1 border-transparent px-1 text-site-body hover:bg-transparent",
              "[&>span:first-child]:size-2.5! [&>span:first-child]:rounded-full!",
              // The label is the 2nd span: the key cap may follow it.
              "[&>span:nth-child(2)]:px-0 [&>span:nth-child(2)]:text-foreground",
              changed.accent && "[&>span:nth-child(2)]:[font-variation-settings:'wght'_550,'opsz'_18]"
            )}
          />
        </Word>{" "}
        <Text id="c">accents,</Text>{" "}
        <Word id="font" hoverIndex={2} label="Heading font" shortcut="F" value={font === "custom" ? custom?.n : font} text={headingFontLabel(font, custom)} changed={changed.font}>
          {/* The last row is an action, not a value: it opens the Google
              Fonts picker and leaves the selection alone. */}
          <Select
            value={font}
            onValueChange={(v) => (v === BROWSE ? browse() : setFont(v as HeadingFont))}
          >
            <SelectTrigger variant="borderless" className={WORD} aria-label="Heading font" />
            <SelectContent>
              {fonts.map((f, i) => (
                <SelectItem key={f} value={f} index={i}>
                  {headingFontLabel(f, custom)}
                </SelectItem>
              ))}
              <SelectItem value={BROWSE} index={fonts.length}>
                Browse Google Fonts…
              </SelectItem>
            </SelectContent>
          </Select>
        </Word>{" "}
        <Text id="d">headings,</Text>{" "}
        {customWeight && (
          <>
            <Text id="w1">at</Text>{" "}
            <Word id="weight" hoverIndex={3} label="Heading weight" value={String(weight)} text={headingWeightLabel(weight)} changed={weight !== null}>
              <HeadingWeightSelect triggerClassName={cn(WORD, "lowercase")} />
            </Word>{" "}
            <Text id="w2">weight,</Text>{" "}
          </>
        )}
        <Word id="shape" hoverIndex={4} label="Radius" shortcut="R" value={shape} text={textOf(shapeOptions, shape)} changed={changed.shape}>
          <Select value={shape} onValueChange={(v) => setShape(v as ShapeVariant)}>
            <SelectTrigger variant="borderless" className={cn(WORD, "lowercase")} aria-label="Radius" />
            <SelectContent>
              {shapeOptions.map((o, i) => (
                <SelectItem key={o.value} value={o.value} index={i}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Word>{" "}
        <Text id="e">corners at</Text>{" "}
        <Word id="size" hoverIndex={5} label="Size" shortcut="S" value={size} text={textOf(sizeOptions, size)} changed={changed.size}>
          <Select value={size} onValueChange={(v) => setSize(v as SizeVariant)}>
            <SelectTrigger variant="borderless" className={cn(WORD, "lowercase")} aria-label="Size" />
            <SelectContent>
              {sizeOptions.map((o, i) => (
                <SelectItem key={o.value} value={o.value} index={i}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Word>{" "}
        <Text id="f">size,</Text>{" "}
        <Word id="icons" hoverIndex={6} label="Icons" shortcut="I" value={iconLibrary} text={iconLibraryLabels[iconLibrary]} changed={changed.icons}>
          <Select value={iconLibrary} onValueChange={(v) => setIconLibrary(v as IconLibrary)}>
            <SelectTrigger variant="borderless" className={WORD} aria-label="Icons" />
            <SelectContent>
              {iconLibraryOrder.map((lib, i) => (
                <SelectItem key={lib} value={lib} index={i}>
                  {iconLibraryLabels[lib]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Word>{" "}
        <Text id="g">icons and</Text>{" "}
        <Word id="hover" hoverIndex={7} label="Hover" shortcut="H" value={hoverMode} text={HOVER_MODE_LABELS[hoverMode]} changed={changed.hover}>
          <Select value={hoverMode} onValueChange={(v) => setHoverMode(v as HoverMode)}>
            <SelectTrigger variant="borderless" className={cn(WORD, "lowercase")} aria-label="Hover" />
            <SelectContent>
              {HOVER_MODES.map((m, i) => (
                <SelectItem key={m} value={m} index={i}>
                  {HOVER_MODE_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Word>{" "}
        <Text id="h">hover, built on</Text>{" "}
        {/* The period never wraps to a line of its own. */}
        <span className="whitespace-nowrap">
          <Word id="base" hoverIndex={8} label="Primitive" value={base} text={textOf(baseOptions, base)} changed={changed.base}>
            <Select value={base} onValueChange={(v) => setBase(v as Base)}>
              <SelectTrigger variant="borderless" className={WORD} aria-label="Primitive" />
              <SelectContent>
                {baseOptions.map((o, i) => (
                  <SelectItem key={o.value} value={o.value} index={i}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Word>
          <Text id="i" className="-ml-0.5">.</Text>
        </span>
      </div>
      </TooltipGroup>
      </HoverContext.Provider>
      </MenuOpenContext.Provider>

      <div data-flip="note">
        <AccentContrastNote hex={accent.hex} dark={accent.dark} />
      </div>

      {/* The sentence is what this copies. mt-2 + the column's gap-2: 16px
          under the sentence, and the same 16px on to the credit. */}
      <div data-flip="copy" className={cn("mt-2", credit ? "mb-2" : undefined)}>
        <StarterPromptButton size="sm" className="w-full" />
      </div>

      {credit && <div data-flip="credit">{credit}</div>}
    </div>
  );
}
