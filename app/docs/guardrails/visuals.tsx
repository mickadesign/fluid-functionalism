"use client";

// The drawings of /docs/guardrails: a don't beside a do, framed and captioned
// like the examples on /docs/skill. The do side is the real component wherever
// there is one. The don't side breaks its rule in an inline style, so the
// linter still checks every class in this file.

import type { ComponentType, CSSProperties, ReactNode } from "react";
import { House as PhHouse, MagnifyingGlass as PhSearch, Bell as PhBell } from "@phosphor-icons/react";
import { useMotionValue } from "motion/react";
import { Button } from "@/components/ui/button";
import { Elevated } from "@/lib/elevated";
import { fontWeights } from "@/lib/font-weight";
import { useIcons } from "@/lib/icon-context";
import { KeyCap } from "@/lib/key-cap";
import { useShape } from "@/lib/shape-context";
import { cn } from "@/lib/utils";
import type { GuardrailVisualId } from "@/lib/docs/guardrail-visual-ids";
import { FakeCursor } from "../skill/hero-shared";
import { MenuExample } from "../skill/menu-example";

const CAPTIONS = { generic: "Don’t", skill: "Do" };

/** What each side shows, for a screen reader. */
interface Labels {
  dont: string;
  do: string;
}

interface Drawing extends Labels {
  Dont: ComponentType;
  Do: ComponentType;
}

function Side({ mark, caption, label, children }: { mark: string; caption: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-4">
      <div role="img" aria-label={`${caption}: ${label}`} className="flex w-full flex-1 items-center justify-center">
        {/* A picture: nothing in it takes focus or a click. */}
        <div inert className="flex w-full min-w-0 select-none justify-center">
          {children}
        </div>
      </div>
      <span aria-hidden="true" className="text-site-caption text-muted-foreground">
        {mark} {caption}
      </span>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const shape = useShape();
  return <div className={cn("overflow-hidden border border-border/60 px-5 pt-7 pb-4", shape.container)}>{children}</div>;
}

function Pair({ labels, dont, children }: { labels: Labels; dont: ReactNode; /** The do. */ children: ReactNode }) {
  return (
    <Frame>
      <div className="grid gap-8 sm:grid-cols-2 sm:gap-6">
        <Side mark="❌" caption="Don’t" label={labels.dont}>
          {dont}
        </Side>
        <Side mark="✅" caption="Do" label={labels.do}>
          {children}
        </Side>
      </div>
    </Frame>
  );
}

// ── Parts ────────────────────────────────────────────────

function Panel({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const shape = useShape();
  return (
    <div className={cn("w-full max-w-[220px] border border-border bg-background p-4", shape.container, className)} style={style}>
      {children}
    </div>
  );
}

function Field({ className, style, children }: { className?: string; style?: CSSProperties; children?: ReactNode }) {
  const shape = useShape();
  return (
    <div
      className={cn("flex h-9 w-full items-center border border-border bg-background px-3 text-site-body text-foreground", shape.input, className)}
      style={style}
    >
      {children}
    </div>
  );
}

const semibold = { fontVariationSettings: fontWeights.semibold };

// ── Type ─────────────────────────────────────────────────

const typeStyles: Drawing = {
  dont: "a settings card with 4 text sizes that are almost the same",
  do: "the same card with a title, a body and a caption",
  Dont: () => (
    <Panel>
      <p style={{ fontSize: 17, lineHeight: "22px" }}>Billing</p>
      <p className="mt-1 text-muted-foreground" style={{ fontSize: 15, lineHeight: "20px" }}>Pro plan, monthly</p>
      <p className="mt-3 text-foreground" style={{ fontSize: 14, lineHeight: "20px" }}>Next invoice</p>
      <p className="text-muted-foreground" style={{ fontSize: 16, lineHeight: "22px" }}>January 4</p>
    </Panel>
  ),
  Do: () => (
    <Panel>
      <p className="text-site-title text-foreground" style={semibold}>Billing</p>
      <p className="mt-1 text-site-body text-muted-foreground">Pro plan, monthly</p>
      <p className="mt-3 text-site-body text-foreground">Next invoice</p>
      <p className="text-site-body text-muted-foreground">January 4</p>
    </Panel>
  ),
};

const PLAN = [
  ["Pro plan", 900],
  ["$12 a month", 500],
  ["Unlimited projects", 300],
  ["Priority support", 650],
] as const;

const weights: Drawing = {
  dont: "a list where each line has a different weight",
  do: "a semibold heading over lines of normal text",
  Dont: () => (
    <Panel className="flex flex-col gap-1.5 text-site-subtitle text-foreground">
      {PLAN.map(([line, wght]) => (
        <span key={line} style={{ fontVariationSettings: `'wght' ${wght}, 'opsz' 14` }}>{line}</span>
      ))}
    </Panel>
  ),
  Do: () => (
    <Panel className="flex flex-col gap-1.5 text-site-subtitle text-foreground">
      <p className="text-site-title" style={semibold}>{PLAN[0][0]}</p>
      {PLAN.slice(1).map(([line]) => (
        <p key={line} style={{ fontVariationSettings: fontWeights.normal }}>{line}</p>
      ))}
    </Panel>
  ),
};

function Members({ label }: { label: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {label}
      {["Ada Moreau", "Sam Okafor"].map((name) => (
        <span key={name} className="text-site-body text-foreground">{name}</span>
      ))}
    </div>
  );
}

const capsAndTracking: Drawing = {
  dont: "a section label in spaced out capitals",
  do: "the same label in sentence case",
  Dont: () => (
    <Members
      label={
        <span className="text-site-caption text-muted-foreground" style={{ textTransform: "uppercase", letterSpacing: "0.14em" }}>
          Team members
        </span>
      }
    />
  ),
  Do: () => <Members label={<span className="text-site-caption text-muted-foreground">Team members</span>} />,
};

// ── Color ────────────────────────────────────────────────

function Message({ tones }: { tones?: [CSSProperties, CSSProperties, CSSProperties] }) {
  const Mail = useIcons().mail;
  return (
    <div className="flex items-start gap-2.5">
      <Mail size={16} strokeWidth={1.5} className={cn("mt-0.5 shrink-0", tones ? "text-muted-foreground" : "text-[color:var(--fluid-accent,#6B97FF)]")} />
      <div className="flex min-w-0 flex-col gap-0.5 text-site-body">
        <span className="text-foreground" style={tones?.[0]}>Ada invited you</span>
        <span className="text-muted-foreground" style={tones?.[1]}>To the Atlas project</span>
        <span className="text-muted-foreground" style={tones?.[2]}>2 minutes ago</span>
      </div>
    </div>
  );
}

const textColors: Drawing = {
  dont: "a message in blue, green and orange text",
  do: "the same message in strong and muted text, with a colored icon",
  Dont: () => <Message tones={[{ color: "#2563EB" }, { color: "#16A34A" }, { color: "#EA580C" }]} />,
  Do: () => <Message />,
};

function FocusRow({ rings }: { rings: CSSProperties[] }) {
  const shape = useShape();
  const Search = useIcons().search;
  return (
    <div className="flex w-full max-w-[220px] flex-col items-center gap-5">
      <Field className="gap-2" style={rings[0]}>
        <Search size={16} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />
        <span className="text-muted-foreground">Search</span>
      </Field>
      <div className="flex gap-5">
        <div className={shape.button} style={rings[1]}><Button variant="secondary">Cancel</Button></div>
        <div className={shape.button} style={rings[2]}><Button variant="primary">Save</Button></div>
      </div>
    </div>
  );
}

const RING: CSSProperties = { outline: "1px solid var(--focus-ring, #6B97FF)", outlineOffset: 2 };

const focusRing: Drawing = {
  dont: "3 controls with 3 different focus rings",
  do: "the same 3 controls with the same focus ring",
  Dont: () => (
    <FocusRow
      rings={[
        { outline: "3px solid #F59E0B", outlineOffset: 0 },
        { outline: "1px dashed currentColor", outlineOffset: 4 },
        { outline: "2px solid #A855F7", outlineOffset: 2 },
      ]}
    />
  ),
  Do: () => <FocusRow rings={[RING, RING, RING]} />,
};

/** Three things that take the accent: a switch, a link and a progress bar. */
function Accented({ colors }: { colors: [string, string, string] }) {
  return (
    <div className="flex w-full max-w-[200px] flex-col gap-4">
      <div className="flex items-center justify-between text-site-body text-foreground">
        Notifications
        <span className="flex h-5 w-8 justify-end rounded-full p-0.5" style={{ background: colors[0] }}>
          <span className="size-4 rounded-full bg-white" />
        </span>
      </div>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-hover">
        <span className="block h-full w-2/3 rounded-full" style={{ background: colors[1] }} />
      </span>
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2.5 rounded-full" style={{ background: i ? "var(--hover)" : colors[2] }} />
        ))}
      </div>
    </div>
  );
}

const accent: Drawing = {
  dont: "a new green accent that 1 of the 3 controls missed",
  do: "the green accent on all 3 controls",
  Dont: () => <Accented colors={["#10B981", "#6B97FF", "#10B981"]} />,
  Do: () => <Accented colors={["#10B981", "#10B981", "#10B981"]} />,
};

/** One hovered row, on a light and a dark surface. */
function HoveredRows({ fill }: { fill: (dark: boolean) => string }) {
  const shape = useShape();
  return (
    <div className="flex w-full max-w-[240px] gap-3">
      {[false, true].map((dark) => (
        <div
          key={String(dark)}
          className={cn("flex flex-1 flex-col border border-border/60 p-1.5 text-site-body", shape.container)}
          style={{ background: dark ? "#1C1C1C" : "#FFFFFF", color: dark ? "#FAFAFA" : "#171717" }}
        >
          <span className={cn("px-2 py-1.5", shape.bg)} style={{ background: fill(dark) }}>Drafts</span>
          <span className="px-2 py-1.5">Sent</span>
        </div>
      ))}
    </div>
  );
}

const stateFills: Drawing = {
  dont: "the same light gray hover on a light and a dark surface, where it hides the text",
  do: "a see-through hover that works on both",
  Dont: () => <HoveredRows fill={() => "#EDEDED"} />,
  Do: () => <HoveredRows fill={(dark) => (dark ? "rgb(255 255 255 / 0.1)" : "rgb(0 0 0 / 0.06)")} />,
};

// ── Links and forms ──────────────────────────────────────

/** A phone's screen with a focused field. Zoomed, the form runs off it. */
function Phone({ zoomed }: { zoomed?: boolean }) {
  return (
    <div className="h-[168px] w-[150px] overflow-hidden border border-border bg-background" style={{ borderRadius: 20 }}>
      <div
        className="flex w-[148px] flex-col gap-2 px-3 pt-6"
        style={zoomed ? { transform: "scale(1.45) translate(14px, -4px)", transformOrigin: "0 0" } : undefined}
      >
        <span className="text-site-caption text-muted-foreground">Project name</span>
        <Field className="whitespace-nowrap" style={{ ...RING, fontSize: zoomed ? 13 : 16 }}>Atlas</Field>
        <Button variant="primary" className="w-full">Save</Button>
      </div>
    </div>
  );
}

const touchFields: Drawing = {
  dont: "a phone zoomed into a form, with half of it cut off",
  do: "the same form, whole, while you type",
  Dont: () => <Phone zoomed />,
  Do: () => <Phone />,
};

const browserPopup: Drawing = {
  dont: "a gray browser popup that names the website",
  do: "a dialog in the app’s own style",
  Dont: () => (
    <div
      className="flex w-full max-w-[230px] flex-col gap-3 p-3.5"
      style={{ background: "#ECECEC", color: "#1D1D1F", borderRadius: 10, fontFamily: "system-ui", boxShadow: "0 8px 24px rgb(0 0 0 / 0.2)", fontSize: 13, lineHeight: "18px" }}
    >
      <span>
        <strong>acme.com says</strong>
        <br />
        Delete it?
      </span>
      <span className="flex justify-end gap-2">
        {["Cancel", "OK"].map((l) => (
          <span key={l} className="px-3 py-0.5" style={{ borderRadius: 5, background: l === "OK" ? "#0A7AFF" : "#FFFFFF", color: l === "OK" ? "#FFFFFF" : "#1D1D1F" }}>{l}</span>
        ))}
      </span>
    </div>
  ),
  Do: () => <OwnDialog />,
};

function OwnDialog() {
  const shape = useShape();
  return (
    <Elevated offset={4} className={cn("flex w-full max-w-[230px] flex-col gap-4 p-4", shape.container)}>
      <span className="flex flex-col gap-1">
        <span className="text-site-subtitle text-foreground" style={semibold}>Delete Atlas?</span>
        <span className="text-site-body text-muted-foreground">You can restore it for 30 days.</span>
      </span>
      <span className="flex justify-end gap-2">
        <Button variant="ghost" size="compact">Cancel</Button>
        <Button variant="primary" size="compact">Delete</Button>
      </span>
    </Elevated>
  );
}

// ── Layout and surfaces ──────────────────────────────────

const MENU = ["Rename", "Duplicate", "Archive"];

function MenuRows() {
  return MENU.map((l) => (
    <span key={l} className="px-2.5 py-1.5 text-site-body text-foreground">{l}</span>
  ));
}

function InDialog({ children }: { children: ReactNode }) {
  const shape = useShape();
  return (
    <Elevated offset={4} className={cn("flex h-[172px] w-full max-w-[220px] flex-col gap-2 p-4", shape.container)}>
      <span className="text-site-subtitle text-foreground" style={semibold}>Settings</span>
      {children}
    </Elevated>
  );
}

function RaisedMenu() {
  const shape = useShape();
  return (
    <InDialog>
      <Elevated offset={2} className={cn("ml-auto flex w-32 flex-col p-1", shape.container)}><MenuRows /></Elevated>
    </InDialog>
  );
}

function FlatMenu() {
  const shape = useShape();
  return (
    <InDialog>
      <div className={cn("ml-auto flex w-32 flex-col p-1", shape.container)}><MenuRows /></div>
    </InDialog>
  );
}

const elevated: Drawing = {
  dont: "a menu that blends into the dialog under it",
  do: "the same menu, lifted off the dialog",
  Dont: FlatMenu,
  Do: RaisedMenu,
};

/** An app set to Pill. */
function PillApp({ radius }: { radius: number }) {
  return (
    <div className="flex w-full max-w-[200px] flex-col gap-3 border border-border bg-background p-4" style={{ borderRadius: radius === 999 ? 24 : radius }}>
      <span className="flex h-9 items-center border border-border px-4 text-site-body text-muted-foreground" style={{ borderRadius: radius }}>Email</span>
      <span className="flex h-9 items-center justify-center bg-foreground text-site-body text-background" style={{ borderRadius: 999 }}>Subscribe</span>
    </div>
  );
}

const radiusSetting: Drawing = {
  dont: "a pill button in a card with sharp corners",
  do: "a card, a field and a button that are all rounded",
  Dont: () => <PillApp radius={3} />,
  Do: () => <PillApp radius={999} />,
};

const HINTS = [["Search", "K"], ["Copy", "C"], ["Undo", "Z"]] as const;

const CAP_STYLES: CSSProperties[] = [
  { border: "1px solid currentColor", borderRadius: 6, padding: "1px 6px" },
  { fontFamily: "monospace" },
  { background: "var(--foreground)", color: "var(--background)", borderRadius: 999, padding: "1px 8px" },
];

function Hints({ cap }: { cap: (letter: string, i: number) => ReactNode }) {
  return (
    <div className="flex w-full max-w-[180px] flex-col gap-2.5 text-site-body text-foreground">
      {HINTS.map(([label, letter], i) => (
        <span key={label} className="flex h-5 items-center justify-between">{label}{cap(letter, i)}</span>
      ))}
    </div>
  );
}

const keyCap: Drawing = {
  dont: "3 shortcuts drawn in 3 different ways",
  do: "the same 3 shortcuts, all drawn the same way",
  Dont: () => <Hints cap={(l, i) => <span className="text-site-caption" style={CAP_STYLES[i]}>⌘{l}</span>} />,
  Do: () => <Hints cap={(l) => <span className="flex gap-0.5"><KeyCap>⌘</KeyCap><KeyCap>{l}</KeyCap></span>} />,
};

/** An icon button at rest under the pointer, with or without its bubble. */
function Hinted({ tip }: { tip?: string }) {
  const shape = useShape();
  const icons = useIcons();
  const Archive = icons.inbox;
  const x = useMotionValue(20);
  const y = useMotionValue(22);
  const one = useMotionValue(1);
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span
        className={cn("bg-foreground px-2 py-1 text-site-caption text-background", shape.bg, !tip && "invisible")}
      >
        {tip ?? "Archive"}
      </span>
      <div className="relative">
        <span className={cn("flex size-9 items-center justify-center bg-hover text-foreground", shape.button)}>
          <Archive size={16} strokeWidth={1.5} />
        </span>
        <FakeCursor x={x} y={y} scale={one} opacity={one} />
      </div>
    </div>
  );
}

const iconTooltip: Drawing = {
  dont: "an icon button under the pointer with no explanation",
  do: "the same button with a tooltip that says Archive",
  Dont: () => <Hinted />,
  Do: () => <Hinted tip="Archive" />,
};

// ── Motion ───────────────────────────────────────────────

function HoverExample() {
  return (
    <Frame>
      <MenuExample captions={CAPTIONS} />
    </Frame>
  );
}

// ── Code ─────────────────────────────────────────────────

function Toolbar({ mixed }: { mixed?: boolean }) {
  const icons = useIcons();
  const { home: Home, search: Search, bell: Bell, settings: Settings } = icons;
  return (
    <div className="flex items-center gap-5 text-foreground">
      {mixed ? <PhHouse size={24} weight="fill" /> : <Home size={24} strokeWidth={1.5} />}
      <Search size={24} strokeWidth={1.5} />
      {mixed ? <PhBell size={24} weight="bold" /> : <Bell size={24} strokeWidth={1.5} />}
      {mixed ? <PhSearch size={24} weight="thin" /> : <Settings size={24} strokeWidth={1.5} />}
    </div>
  );
}

const iconSet: Drawing = {
  dont: "4 icons in different styles, some filled, some thin",
  do: "4 icons with the same line",
  Dont: () => <Toolbar mixed />,
  Do: () => <Toolbar />,
};

const drawn = ({ Dont, Do, ...labels }: Drawing) =>
  function RuleDrawing() {
    return (
      <Pair labels={labels} dont={<Dont />}>
        <Do />
      </Pair>
    );
  };

export const GUARDRAIL_VISUALS: Record<GuardrailVisualId, ComponentType> = {
  "ff/type-styles": drawn(typeStyles),
  "ff/three-weights": drawn(weights),
  "ff/no-case-or-tracking": drawn(capsAndTracking),
  "ff/two-text-colors": drawn(textColors),
  "ff/focus-ring-token": drawn(focusRing),
  "ff/accent-token": drawn(accent),
  "ff/state-fills": drawn(stateFills),
  "ff/icon-tooltip": drawn(iconTooltip),
  "ff/touch-fields": drawn(touchFields),
  "ff/no-browser-popups": drawn(browserPopup),
  "ff/elevated-panels": drawn(elevated),
  "ff/shape-radius": drawn(radiusSetting),
  "ff/key-cap": drawn(keyCap),
  "ff/one-hover": HoverExample,
  "ff/one-icon-set": drawn(iconSet),
};
