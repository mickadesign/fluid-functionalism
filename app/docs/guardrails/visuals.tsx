"use client";

// The drawings of /docs/guardrails: a don't beside a do, framed and captioned
// like the examples on /docs/skill. The do side is the real component wherever
// there is one. The don't side breaks its rule in an inline style, so the
// linter still checks every class in this file.

import { useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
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
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { useFluidHover, useRegisterFluidHoverItem } from "@/registry/default/hooks/use-fluid-hover";
import { Compare, FakeCursor, glideStep, turns, useLoop, usePlayback, useScriptCursor, type Side } from "../skill/hero-shared";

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
  return <div className={cn("overflow-hidden border border-border/60 px-5 pt-6 pb-4", shape.container)}>{children}</div>;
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
      {PLAN.map(([line, wght], i) => (
        <span key={line} className={i ? "text-muted-foreground" : undefined} style={{ fontVariationSettings: `'wght' ${wght}, 'opsz' 14` }}>{line}</span>
      ))}
    </Panel>
  ),
  Do: () => (
    <Panel className="flex flex-col gap-1.5 text-site-subtitle text-foreground">
      <p className="text-site-title" style={semibold}>{PLAN[0][0]}</p>
      {PLAN.slice(1).map(([line]) => (
        <p key={line} className="text-muted-foreground" style={{ fontVariationSettings: fontWeights.normal }}>{line}</p>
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

const ALERTS = [
  { icon: "check", color: "#16A34A", title: "Payment received", detail: "Invoice 204, $48" },
  { icon: "clock", color: "#D97706", title: "Trial ends Friday", detail: "3 seats on the Pro plan" },
  { icon: "circle-alert", color: "#DC2626", title: "Card declined", detail: "Visa ending in 4242" },
] as const;

/** Billing alerts, with the status color on the words or on the icon. */
function Alerts({ colored }: { colored: "text" | "icon" }) {
  const icons = useIcons();
  return (
    <div className="flex flex-col gap-3">
      {ALERTS.map(({ icon, color, title, detail }) => {
        const Icon = icons[icon];
        const text = colored === "text" ? { color } : undefined;
        return (
          <div key={title} className="flex items-start gap-2.5 text-site-body">
            <span className="mt-px shrink-0 text-muted-foreground" style={colored === "icon" ? { color } : undefined}>
              <Icon size={16} strokeWidth={1.5} />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-foreground" style={text}>{title}</span>
              <span className="text-muted-foreground" style={text}>{detail}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const textColors: Drawing = {
  dont: "3 billing alerts written in green, orange and red",
  do: "the same alerts in strong and muted text, with the color on their icons",
  Dont: () => <Alerts colored="text" />,
  Do: () => <Alerts colored="icon" />,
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

/** The first row of a list, focused: with no room around it, or 4px. */
function RingList({ room }: { room?: boolean }) {
  const shape = useShape();
  return (
    <div className="flex w-full max-w-[220px] border border-border bg-background text-site-body text-foreground">
      <span className={cn("flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden", room && "p-1")}>
        {["Invoices", "Contracts", "Receipts"].map((name, i) => (
          <span key={name} className={cn("flex h-9 shrink-0 items-center px-3", i === 0 && "bg-hover", shape.item)} style={i === 0 ? RING : undefined}>
            {name}
          </span>
        ))}
      </span>
    </div>
  );
}

const focusRingRoom: Drawing = {
  dont: "a list whose focused first row has its ring cut on 3 sides",
  do: "the same list with 4px around its rows, and the whole ring",
  Dont: () => <RingList />,
  Do: () => <RingList room />,
};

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

const ACCENT = "var(--fluid-accent, #6B97FF)";
/** The hex someone pasted. Turned from the accent, so it stands out whichever
 *  accent the visitor picked. */
const PASTED = `oklch(from ${ACCENT} l c calc(h + 150))`;

const accent: Drawing = {
  dont: "your accent on 2 of the 3 controls, and another color on the one with a pasted hex",
  do: "your accent on all 3 controls",
  Dont: () => <Accented colors={[ACCENT, PASTED, ACCENT]} />,
  Do: () => <Accented colors={[ACCENT, ACCENT, ACCENT]} />,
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

// ── Forms and dialogs ──────────────────────────────────────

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

const PEOPLE = [["Ada Moreau", "Can edit"], ["Sam Okafor", "Can view"], ["Lin Chen", "Can view"]];
const ROLES = ["Can edit", "Can view", "Remove"];

/** A share dialog with the first person's role menu open over the others. */
function ShareDialog({ raised }: { raised?: boolean }) {
  const shape = useShape();
  const { check: Check, "chevron-down": ChevronDown } = useIcons();
  const menu = cn("absolute top-[70px] right-3 flex w-32 flex-col p-1", shape.container);
  const rows = ROLES.map((role, i) => (
    <span key={role} className={cn("flex h-7 items-center justify-between px-2 text-site-body text-foreground", i === 0 && "bg-hover", shape.bg)}>
      {role}
      {i === 0 && <Check size={14} strokeWidth={1.5} />}
    </span>
  ));
  return (
    <Elevated offset={4} className={cn("relative flex h-[184px] w-full max-w-[240px] flex-col gap-3 p-4", shape.container)}>
      <span className="text-site-subtitle text-foreground" style={semibold}>Share Atlas</span>
      {PEOPLE.map(([name, role]) => (
        <span key={name} className="flex h-5 items-center justify-between text-site-body text-foreground">
          {name}
          <span className="flex items-center gap-1 text-muted-foreground">
            {role}
            <ChevronDown size={14} strokeWidth={1.5} />
          </span>
        </span>
      ))}
      {raised ? (
        <Elevated offset={2} className={menu}>{rows}</Elevated>
      ) : (
        // The dialog's own background, and no shadow.
        <div className={menu} style={{ background: "inherit" }}>{rows}</div>
      )}
    </Elevated>
  );
}

const elevated: Drawing = {
  dont: "an open menu that melts into the dialog and the names behind it",
  do: "the same menu, lifted off the dialog",
  Dont: () => <ShareDialog />,
  Do: () => <ShareDialog raised />,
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

const MAILBOXES = ["Inbox", "Drafts", "Sent", "Archive", "Trash"];
const mailRow = "relative z-10 flex h-8 w-full items-center px-3 text-site-body text-foreground";

/** A highlight per row: it's gone in the gap, then on again. */
function RowHovers() {
  const shape = useShape();
  return (
    <div className="flex w-full flex-col gap-0.5">
      {MAILBOXES.map((label) => (
        <div key={label} data-row="" className={cn(mailRow, "[&:is(:hover,[data-script-hover])]:bg-active", shape.bg)}>{label}</div>
      ))}
    </div>
  );
}

function MailRow({ index, label, registerItem }: { index: number; label: string; registerItem: (index: number, element: HTMLElement | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useRegisterFluidHoverItem(registerItem, index, ref);
  return <div ref={ref} data-row="" className={mailRow}>{label}</div>;
}

/** The same rows and the same fill, with 1 highlight that travels. */
function SharedHover() {
  const shape = useShape();
  const ref = useRef<HTMLDivElement>(null);
  const hover = useFluidHover(ref);
  return (
    <div ref={ref} className="relative flex w-full flex-col gap-0.5" {...hover.handlers}>
      <FluidHoverHighlight hover={hover} className={cn("bg-active", shape.bg)} />
      {MAILBOXES.map((label, i) => (
        <MailRow key={label} index={i} label={label} registerItem={hover.registerItem} />
      ))}
    </div>
  );
}

/** Down the list a row at a time, then back up in longer jumps. Nothing is
 *  selected: the highlight is the whole story. */
const HOVER_PATH = [0, 1, 2, 3, 4, 2, 0];
const HOVER_REST_MS = 150;

function HoverExample() {
  const { rootRef, playing, bind } = usePlayback();
  const cursor = useScriptCursor(rootRef, playing);
  const [active, setActive] = useState<Side | null>(null);
  useLoop(
    playing,
    turns(setActive, (side) => HOVER_PATH.map((row) => glideStep(cursor, `[data-side="${side}"] [data-row]`, row, HOVER_REST_MS))),
  );
  return (
    <Frame>
      <Compare
        rootRef={rootRef}
        bind={bind}
        bare
        captions={CAPTIONS}
        active={playing ? active : null}
        cursor={playing ? cursor : null}
        generic={<RowHovers />}
        skill={<SharedHover />}
      />
    </Frame>
  );
}

// ── Components ─────────────────────────────────────────────────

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

const STATUSES = ["Active", "Paused", "Archived"];

/** What the browser draws: its own box, font and blue. */
function NativeSelect() {
  return (
    <div className="flex h-[148px] w-full max-w-[200px] flex-col gap-1.5">
      <span className="text-site-caption text-muted-foreground">Status</span>
      <div style={{ fontFamily: "system-ui", fontSize: 13, lineHeight: "18px", color: "#1D1D1F" }}>
        <span className="flex w-fit items-center gap-1.5 px-2 py-0.5" style={{ background: "#EFEFEF", border: "1px solid #767676", borderRadius: 3 }}>
          Active <span style={{ fontSize: 9 }}>▼</span>
        </span>
        <span className="mt-0.5 flex w-[110px] flex-col" style={{ background: "#FFFFFF", border: "1px solid #767676" }}>
          {STATUSES.map((s, i) => (
            <span key={s} className="px-2 py-px" style={i ? undefined : { background: "#1967D2", color: "#FFFFFF" }}>{s}</span>
          ))}
        </span>
      </div>
    </div>
  );
}

/** Select as it looks open. Drawn, so the page has no popup open on load. */
function OwnSelect() {
  const shape = useShape();
  const { check: Check, "chevron-down": ChevronDown } = useIcons();
  return (
    <div className="flex h-[148px] w-full max-w-[200px] flex-col gap-1.5">
      <span className="text-site-caption text-muted-foreground">Status</span>
      <Field className="justify-between">
        Active
        <ChevronDown size={16} strokeWidth={1.5} className="text-muted-foreground" />
      </Field>
      <Elevated offset={2} className={cn("flex flex-col p-1", shape.container)}>
        {STATUSES.map((s, i) => (
          <span key={s} className={cn("flex h-7 items-center justify-between px-2 text-site-body text-foreground", i === 0 && "bg-hover", shape.bg)}>
            {s}
            {i === 0 && <Check size={14} strokeWidth={1.5} />}
          </span>
        ))}
      </Elevated>
    </div>
  );
}

const nativePickers: Drawing = {
  dont: "a browser’s select, with its own font, gray box and blue list",
  do: "a select in the app’s own style",
  Dont: () => <NativeSelect />,
  Do: () => <OwnSelect />,
};

const iconSet: Drawing = {
  dont: "4 icons in different styles, some filled, some thin",
  do: "4 icons with the same line",
  Dont: () => <Toolbar mixed />,
  Do: () => <Toolbar />,
};

// ── Spacing ──────────────────────────────────────────────

const SHARE_ROWS = [["Ada Moreau", "Owner"], ["Sam Okafor", "Can edit"], ["Lin Chen", "Can view"]] as const;

/** The distance between 2 rows, filled and measured like in Figma. */
function Measured({ px, off }: { px: number; off?: boolean }) {
  return (
    <span className="flex items-center justify-end" style={{ height: px, background: `color-mix(in oklab, ${off ? "#F43F5E" : ACCENT} 16%, transparent)` }}>
      <span className="pr-1 text-foreground tabular-nums" style={{ fontSize: 10, lineHeight: 1 }}>{px}</span>
    </span>
  );
}

function MeasuredRows({ gaps, off }: { gaps: [number, number, number]; off?: boolean }) {
  return (
    <Panel className="flex flex-col">
      <span className="text-site-subtitle text-foreground" style={semibold}>Members</span>
      {SHARE_ROWS.map(([name, role], i) => (
        <span key={name} className="flex flex-col">
          <Measured px={gaps[i]} off={off} />
          <span className="flex justify-between text-site-body text-foreground">
            {name}
            <span className="text-muted-foreground">{role}</span>
          </span>
        </span>
      ))}
    </Panel>
  );
}

const spacingScale: Drawing = {
  dont: "a list with gaps of 17, 11 and 13 pixels",
  do: "the same list with 12 pixels everywhere",
  Dont: () => <MeasuredRows gaps={[17, 11, 13]} off />,
  Do: () => <MeasuredRows gaps={[12, 12, 12]} />,
};

/** 3 rows in a dashed container: a margin under each, or 1 gap between them. */
function GapRows({ trailing }: { trailing?: boolean }) {
  const shape = useShape();
  const band = (key: string, off?: boolean) => <span key={key} style={{ height: 12, background: `color-mix(in oklab, ${off ? "#F43F5E" : ACCENT} 16%, transparent)` }} />;
  return (
    <div className={cn("w-full max-w-[220px] border border-dashed border-border p-3", shape.container)}>
      <div className="flex flex-col">
        {SHARE_ROWS.map(([name], i) => [
          <span key={name} className={cn("flex h-8 items-center bg-hover px-3 text-site-body text-foreground", shape.bg)}>{name}</span>,
          i < 2 ? band(`${name} gap`) : trailing ? band(`${name} gap`, true) : null,
        ])}
      </div>
    </div>
  );
}

const containerGap: Drawing = {
  dont: "a list with a margin under each row, so the last one leaves extra space at the bottom",
  do: "the same list with gaps between the rows only, and even space all around",
  Dont: () => <GapRows trailing />,
  Do: () => <GapRows />,
};

/** A photo over a long title: pulled up, the 2nd line lands on the photo. */
function Cover({ pulled }: { pulled?: boolean }) {
  const shape = useShape();
  return (
    <div className="flex h-[156px] w-full max-w-[200px] flex-col">
      <span className={cn("block h-20 w-full", shape.container)} style={{ background: `linear-gradient(135deg, ${ACCENT}, color-mix(in oklab, ${ACCENT} 40%, white))` }} />
      <div className="relative flex flex-col px-2" style={{ marginTop: pulled ? -34 : 12 }}>
        <span className="text-site-subtitle text-foreground" style={semibold}>A weekend walk along the Lisbon coast</span>
        <span className="text-site-body text-muted-foreground">6 min read</span>
      </div>
    </div>
  );
}

const pulledUp: Drawing = {
  dont: "a title pulled up over the photo above it, hard to read",
  do: "the same title under the photo, with room between them",
  Dont: () => <Cover pulled />,
  Do: () => <Cover />,
};

/** 2 blocks with empty boxes between them, or with 1 gap. */
function Blocks({ spacers }: { spacers?: boolean }) {
  const shape = useShape();
  const block = (label: string) => <span className={cn("flex h-9 items-center bg-hover px-3 text-site-body text-foreground", shape.bg)}>{label}</span>;
  return (
    <div className="flex w-full max-w-[200px] flex-col">
      {block("Profile")}
      {spacers ? (
        [0, 1].map((i) => (
          <span key={i} className="flex h-5 items-center justify-center border border-dashed text-muted-foreground" style={{ borderColor: "#F43F5E", fontSize: 10, lineHeight: 1 }}>empty box</span>
        ))
      ) : (
        <span className="flex h-10 items-center justify-center text-foreground tabular-nums" style={{ background: `color-mix(in oklab, ${ACCENT} 16%, transparent)`, fontSize: 10, lineHeight: 1 }}>gap 40</span>
      )}
      {block("Billing")}
    </div>
  );
}

const noSpacers: Drawing = {
  dont: "2 sections held apart by 2 empty boxes",
  do: "the same 2 sections with a gap of 40 pixels",
  Dont: () => <Blocks spacers />,
  Do: () => <Blocks />,
};

// ── Navigation ───────────────────────────────────────────

const PAGES = ["Overview", "Members", "Billing", "Security"];

function AppMenu({ current }: { current?: string }) {
  const shape = useShape();
  return (
    <Panel className="flex gap-4 p-2">
      <div className="flex w-24 shrink-0 flex-col gap-0.5">
        {PAGES.map((page) => (
          <span
            key={page}
            className={cn("flex h-7 items-center px-2 text-site-body", page === current ? "bg-active text-foreground" : "text-muted-foreground", shape.bg)}
            style={page === current ? semibold : undefined}
          >
            {page}
          </span>
        ))}
      </div>
      <Lines className="pt-2" />
    </Panel>
  );
}

/** Text too small to read, for the part of a page that isn't the point. */
function Lines({ className }: { className?: string }) {
  return (
    <span className={cn("flex min-w-0 flex-1 flex-col gap-2", className)}>
      {["75%", "100%", "90%", "60%"].map((width) => (
        <span key={width} className="block h-1.5 rounded-full bg-hover" style={{ width }} />
      ))}
    </span>
  );
}

const currentPage: Drawing = {
  dont: "a menu with 4 pages that all look the same",
  do: "the same menu with Billing marked as the current page",
  Dont: () => <AppMenu />,
  Do: () => <AppMenu current="Billing" />,
};

/** A window with its address bar, for what happens to the page. */
function Window({ address, children }: { address: string; children: ReactNode }) {
  const shape = useShape();
  return (
    <div className={cn("flex h-[136px] w-full max-w-[220px] flex-col overflow-hidden border border-border bg-background", shape.container)}>
      <span className="flex h-8 shrink-0 items-center gap-2 border-b border-border px-3">
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full bg-active" />)}
        </span>
        <span className="truncate text-site-caption text-muted-foreground">{address}</span>
      </span>
      {children}
    </div>
  );
}

const realLinks: Drawing = {
  dont: "a Privacy link that leaves you on the same page, with # in the address",
  do: "the same link opening the privacy page",
  Dont: () => (
    <Window address="acme.com/#">
      <span className="flex flex-1 flex-col justify-between p-3">
        <Lines className="flex-none" />
        <span className="flex gap-3 text-site-caption text-muted-foreground">
          <span className="text-foreground underline underline-offset-4">Privacy</span>
          <span>Terms</span>
        </span>
      </span>
    </Window>
  ),
  Do: () => (
    <Window address="acme.com/privacy">
      <span className="flex flex-1 flex-col gap-3 p-3">
        <span className="text-site-subtitle text-foreground" style={semibold}>Privacy</span>
        <Lines />
      </span>
    </Window>
  ),
};

const noReload: Drawing = {
  dont: "a blank window while the next page loads",
  do: "the same window with its menu still there and the next page already in",
  Dont: () => (
    <Window address="acme.com/pricing">
      <span className="h-0.5 w-1/3" style={{ background: ACCENT }} />
      <span className="flex-1" style={{ background: "#FFFFFF" }} />
    </Window>
  ),
  Do: () => (
    <Window address="acme.com/pricing">
      <span className="flex flex-1 gap-3 p-3">
        <span className="flex w-14 shrink-0 flex-col gap-1.5 text-site-caption text-muted-foreground">
          <span>Home</span>
          <span className="text-foreground" style={semibold}>Pricing</span>
          <span>Docs</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-3">
          <span className="text-site-subtitle text-foreground" style={semibold}>Pricing</span>
          <Lines />
        </span>
      </span>
    </Window>
  ),
};

/** Where Back leads someone who came from a search. */
function BackTo({ label, to, away }: { label: string; to: string; away?: boolean }) {
  const shape = useShape();
  const { "arrow-left": Left, search: Search, file: File } = useIcons();
  const Place = away ? Search : File;
  return (
    <div className="flex w-full max-w-[220px] flex-col gap-2">
      <Panel className="flex flex-col gap-3">
        <span className="flex items-center gap-1.5 text-site-body text-muted-foreground">
          <Left size={14} strokeWidth={1.5} />
          {label}
        </span>
        <span className="text-site-subtitle text-foreground" style={semibold}>Invoice 204</span>
      </Panel>
      <span className="self-center text-site-caption text-muted-foreground">goes to</span>
      <span className={cn("flex h-9 items-center gap-2 bg-hover px-3 text-site-body text-foreground", shape.bg)}>
        <Place size={16} strokeWidth={1.5} className="shrink-0" />
        {to}
      </span>
    </div>
  );
}

const realBack: Drawing = {
  dont: "a Back link on an invoice that returns to a search engine",
  do: "a link to Invoices, the page above this one",
  Dont: () => <BackTo label="Back" to="Search results" away />,
  Do: () => <BackTo label="Invoices" to="All invoices" />,
};

/** What a screen reader lists when someone asks for the page's menus. */
function MenuList({ names }: { names: string[] }) {
  const shape = useShape();
  const Menu = useIcons().menu;
  return (
    <Panel className="flex flex-col gap-2 p-3">
      <span className="px-2 text-site-caption text-muted-foreground">Menus on this page</span>
      <span className="flex flex-col">
        {names.map((name, i) => (
          <span key={i} className={cn("flex h-8 items-center gap-2 px-2 text-site-body text-foreground", i === 0 && "bg-hover", shape.bg)}>
            <Menu size={14} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />
            {name}
          </span>
        ))}
      </span>
    </Panel>
  );
}

const namedMenus: Drawing = {
  dont: "a screen reader’s list of 3 menus, all called navigation",
  do: "the same list with Main, Settings and On this page",
  Dont: () => <MenuList names={["navigation", "navigation", "navigation"]} />,
  Do: () => <MenuList names={["Main", "Settings", "On this page"]} />,
};

// ── Loading and speed ────────────────────────────────────

/** A spinner, stopped: the page's drawings don't move. */
function Spinning({ size }: { size: number }) {
  return (
    <span
      className="block shrink-0 rounded-full"
      style={{ width: size, height: size, border: "1.5px solid color-mix(in oklab, currentColor 25%, transparent)", borderTopColor: "currentColor" }}
    />
  );
}

const skeletons: Drawing = {
  dont: "an empty card with a spinner in the middle",
  do: "the same card with gray shapes where 3 people will appear",
  Dont: () => (
    <Panel className="flex h-[136px] items-center justify-center text-muted-foreground">
      <Spinning size={20} />
    </Panel>
  ),
  Do: () => (
    <Panel className="flex h-[136px] flex-col justify-between">
      {["60%", "45%", "52%"].map((width) => (
        <span key={width} className="flex items-center gap-3">
          <span className="size-6 shrink-0 rounded-full bg-hover" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="block h-2 rounded-full bg-hover" style={{ width }} />
            <span className="block h-2 rounded-full bg-hover" style={{ width: "80%" }} />
          </span>
        </span>
      ))}
    </Panel>
  ),
};

/** A button before and while it saves. */
function SaveStates({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-3 text-site-caption text-muted-foreground">
      Before
      <span className="flex"><Button variant="primary">Save changes</Button></span>
      Saving
      <span className="flex">{children}</span>
    </div>
  );
}

function PushedLabel() {
  const shape = useShape();
  return (
    <span className={cn("flex h-9 items-center gap-2 bg-foreground px-4 text-site-body text-background", shape.button)}>
      <Spinning size={14} />
      Save changes
    </span>
  );
}

const buttonLoading: Drawing = {
  dont: "a button that gets wider when a spinner is added beside its label",
  do: "the same button loading at the same width",
  Dont: () => <SaveStates><PushedLabel /></SaveStates>,
  Do: () => <SaveStates><Button variant="primary" loading>Save changes</Button></SaveStates>,
};

/** The same post before and after its photo loads. */
function Post({ photo, held }: { photo?: boolean; held?: boolean }) {
  const shape = useShape();
  const ImageIcon = useIcons().image;
  return (
    <div className={cn("flex h-[136px] flex-1 flex-col gap-2 overflow-hidden border border-border bg-background p-2", shape.container)}>
      {(photo || held) && (
        <span
          className={cn("flex h-16 shrink-0 items-center justify-center text-muted-foreground", !photo && "bg-hover", shape.bg)}
          style={photo ? { background: `linear-gradient(135deg, ${ACCENT}, color-mix(in oklab, ${ACCENT} 40%, white))` } : undefined}
        >
          {!photo && <ImageIcon size={16} strokeWidth={1.5} />}
        </span>
      )}
      <span className="text-site-body text-foreground" style={semibold}>Lisbon</span>
      <Lines className="flex-none" />
    </div>
  );
}

const imageSize: Drawing = {
  dont: "a post whose title is pushed down when its photo loads",
  do: "the same post with a place kept for the photo, so the title stays put",
  Dont: () => <div className="flex w-full max-w-[240px] gap-3"><Post /><Post photo /></div>,
  Do: () => <div className="flex w-full max-w-[240px] gap-3"><Post held /><Post held photo /></div>,
};

const ICON_WALL = [
  "home", "search", "bell", "settings", "star", "heart", "mail", "lock", "users", "calendar", "folder", "file",
  "image", "link", "tag", "filter", "globe", "clock", "play", "pause", "sun", "moon", "rocket", "shield",
] as const;
const ICONS_USED: readonly string[] = ["home", "search", "bell"];

/** What the page downloads, with the 3 icons it shows in full color. */
function Download({ names, total }: { names: readonly (typeof ICON_WALL)[number][]; total: string }) {
  const icons = useIcons();
  return (
    <div className="flex w-full max-w-[220px] flex-col items-center gap-3">
      <span className="flex min-h-[88px] flex-wrap content-center justify-center gap-3">
        {names.map((name) => {
          const Icon = icons[name];
          const used = ICONS_USED.includes(name);
          return (
            <span key={name} className={used ? "text-foreground" : "text-muted-foreground"} style={used ? undefined : { opacity: 0.4 }}>
              <Icon size={16} strokeWidth={1.5} />
            </span>
          );
        })}
      </span>
      <span className="text-site-caption text-muted-foreground">{total}</span>
    </div>
  );
}

const iconImports: Drawing = {
  dont: "a wall of icons loaded for a page that shows 3 of them",
  do: "only the 3 icons the page shows",
  Dont: () => <Download names={ICON_WALL} total="Uses 3, loads the whole set" />,
  Do: () => <Download names={["home", "search", "bell"]} total="Uses 3, loads 3" />,
};

// ── Fades, blends, swaps and lines ───────────────────────

const EVENTS = ["Ada invited Sam", "Sam joined", "Lin sent invoice 204", "Ada changed the plan"];

/** A list cut by its own box: the last row in half, or faded. */
function ScrollingList({ cut }: { cut?: boolean }) {
  const shape = useShape();
  return (
    <div className={cn("flex h-[120px] w-full max-w-[220px] flex-col overflow-hidden border border-border bg-background px-4 pt-3 text-site-body text-foreground", shape.container)}>
      <span className="flex flex-col gap-3" style={cut ? undefined : { maskImage: "linear-gradient(to bottom, #000 45%, transparent 90%)" }}>
        {EVENTS.map((event) => <span key={event} className="whitespace-nowrap">{event}</span>)}
      </span>
    </div>
  );
}

const scrollFade: Drawing = {
  dont: "a list whose last row is cut in half by the edge of its box",
  do: "the same list, its last row fading out",
  Dont: () => <ScrollingList cut />,
  Do: () => <ScrollingList />,
};

/** The same badge on 2 pages. Multiplied with the page, it changes color. */
function Blended({ open }: { open?: boolean }) {
  const shape = useShape();
  return (
    <div className="flex w-full max-w-[240px] gap-3">
      {["#FFFFFF", "#FACC15"].map((page) => (
        <span key={page} className={cn("flex h-24 flex-1 items-center justify-center border border-border/60", shape.container)} style={{ background: page, isolation: "isolate" }}>
          <span style={open ? undefined : { isolation: "isolate" }}>
            <span className="flex size-12 rounded-full" style={{ background: "#38BDF8", mixBlendMode: "multiply" }} />
          </span>
        </span>
      ))}
    </div>
  );
}

const isolateBlends: Drawing = {
  dont: "a blue dot that turns green on a yellow page",
  do: "the same dot, blue on both pages",
  Dont: () => <Blended open />,
  Do: () => <Blended />,
};

/** 3 moments of a copy icon turning into a check. */
function SwapFrames({ blank }: { blank?: boolean }) {
  const shape = useShape();
  const { copy: Copy, check: Check } = useIcons();
  const faded = { opacity: 0.5, transform: "scale(0.8)", filter: "blur(1px)" };
  const frames: { label: string; copy?: CSSProperties; check?: CSSProperties }[] = [
    { label: "Before", copy: {} },
    { label: "Halfway", ...(blank ? {} : { copy: faded, check: faded }) },
    { label: "After", check: {} },
  ];
  return (
    <div className="flex gap-4">
      {frames.map(({ label, copy, check }) => (
        <span key={label} className="flex flex-col items-center gap-2 text-site-caption text-muted-foreground">
          <span className={cn("grid size-11 place-items-center bg-hover text-foreground *:col-start-1 *:row-start-1", shape.button)}>
            {copy && <span style={copy}><Copy size={18} strokeWidth={1.5} /></span>}
            {check && <span style={check}><Check size={18} strokeWidth={1.5} /></span>}
          </span>
          {label}
        </span>
      ))}
    </div>
  );
}

const swapTogether: Drawing = {
  dont: "a button that is empty halfway between its copy icon and its check",
  do: "the same button with both icons shrinking, blurring and fading halfway",
  Dont: () => <SwapFrames blank />,
  Do: () => <SwapFrames />,
};

function StrokeRow({ strokes }: { strokes: [number, number, number, number] }) {
  const { home: Home, search: Search, bell: Bell, settings: Settings } = useIcons();
  return (
    <div className="flex items-center gap-5 text-foreground">
      {[Home, Search, Bell, Settings].map((Icon, i) => <Icon key={i} size={24} strokeWidth={strokes[i]} />)}
    </div>
  );
}

const iconStroke: Drawing = {
  dont: "4 icons from 1 set with thin and thick lines",
  do: "the same 4 icons with 1 line",
  Dont: () => <StrokeRow strokes={[1, 3, 1.5, 2.5]} />,
  Do: () => <StrokeRow strokes={[1.5, 1.5, 1.5, 1.5]} />,
};

// ── Labels, zoom, buttons, height, layers, emoji ─────────

/** 2 filled fields: with nothing but their values, or with their labels. */
function Filled({ labeled }: { labeled?: boolean }) {
  return (
    <Panel className="flex flex-col gap-3">
      {[["City", "Paris"], ["Last name", "Monroe"]].map(([label, text]) => (
        <span key={label} className="flex flex-col gap-1.5">
          {labeled && <span className="text-site-caption text-foreground">{label}</span>}
          <Field>{text}</Field>
        </span>
      ))}
    </Panel>
  );
}

const fieldLabel: Drawing = {
  dont: "2 filled fields, Paris and Monroe, with nothing saying what they are",
  do: "the same fields, labeled City and Last name",
  Dont: () => <Filled />,
  Do: () => <Filled labeled />,
};

/** A receipt on a phone, pinched to zoom: it stays put, or gets closer. */
function Receipt({ closer }: { closer?: boolean }) {
  return (
    <div className="relative h-[168px] w-[150px] overflow-hidden border border-border bg-background" style={{ borderRadius: 20 }}>
      <div
        className="flex flex-col gap-2 px-4 pt-6 text-site-caption text-foreground"
        style={{ transform: closer ? "scale(1.9) translate(-8px, -14px)" : undefined, transformOrigin: "0 0" }}
      >
        {[["Tea", "$4"], ["Cake", "$6"], ["Tip", "$2"], ["Total", "$12"]].map(([item, price]) => (
          <span key={item} className="flex justify-between"><span>{item}</span><span className="tabular-nums">{price}</span></span>
        ))}
      </div>
      {(closer ? [{ left: 14, top: 134 }, { left: 108, top: 40 }] : [{ left: 46, top: 124 }, { left: 86, top: 84 }]).map((finger) => (
        <span key={finger.left} className="absolute size-7 rounded-full border border-border bg-active" style={finger} />
      ))}
    </div>
  );
}

const allowZoom: Drawing = {
  dont: "2 fingers pinching a receipt that stays small",
  do: "the same receipt, larger under the same 2 fingers",
  Dont: () => <Receipt />,
  Do: () => <Receipt closer />,
};

const onePrimary: Drawing = {
  dont: "Discard and Publish as 2 equally strong buttons",
  do: "Publish strong, Discard quieter beside it",
  Dont: () => <div className="flex gap-2">{["Discard", "Publish"].map((label) => <Button key={label} variant="primary">{label}</Button>)}</div>,
  Do: () => <div className="flex gap-2"><Button variant="secondary">Discard</Button><Button variant="primary">Publish</Button></div>,
};

/** A checkout on a phone, its button at the bottom of the page. */
function Checkout({ covered }: { covered?: boolean }) {
  return (
    <div className="flex h-[176px] w-[150px] flex-col overflow-hidden border border-border bg-background" style={{ borderRadius: 20 }}>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-x-0 top-0 flex flex-col justify-between px-3 pt-5 pb-3" style={{ height: covered ? 162 : "100%" }}>
          <span className="flex justify-between text-site-body text-foreground"><span>Total</span><span>$48</span></span>
          <Button variant="primary" className="w-full">Pay</Button>
        </div>
      </div>
      <div className="relative flex h-10 shrink-0 items-center justify-center border-t border-border bg-muted text-site-caption text-muted-foreground">acme.com</div>
    </div>
  );
}

const screenHeight: Drawing = {
  dont: "a phone whose browser bar covers the Pay button",
  do: "the same page, its Pay button above the bar",
  Dont: () => <Checkout covered />,
  Do: () => <Checkout />,
};

/** A dialog, and the page's help button: over it, or under. */
function DialogAndHelp({ over }: { over?: boolean }) {
  const shape = useShape();
  const { "message-circle": Chat } = useIcons();
  return (
    <div className={cn("relative isolate flex h-[160px] w-full max-w-[230px] items-center justify-center overflow-hidden border border-border bg-background", shape.container)}>
      <span className="absolute right-4 bottom-4 flex size-11 items-center justify-center rounded-full" style={{ background: ACCENT, color: "#FFFFFF", zIndex: over ? 3 : 0 }}>
        <Chat size={20} strokeWidth={1.5} />
      </span>
      <span className="absolute inset-0 z-[1] bg-black/40" />
      <Elevated offset={4} className={cn("relative z-[2] flex w-[190px] flex-col gap-4 p-4", shape.container)}>
        <span className="text-site-subtitle text-foreground" style={semibold}>Delete Atlas?</span>
        <span className="flex justify-end"><Button variant="primary" size="compact">Delete</Button></span>
      </Elevated>
    </div>
  );
}

const layers: Drawing = {
  dont: "a help button floating over a dialog and covering its Delete button",
  do: "the same dialog above the help button",
  Dont: () => <DialogAndHelp over />,
  Do: () => <DialogAndHelp />,
};

/** 3 buttons, their icons from the set or from the keyboard. */
function IconButtons({ emoji }: { emoji?: boolean }) {
  const { rocket: Rocket, lock: Lock, bell: Bell } = useIcons();
  return (
    <div className="flex flex-col items-start gap-2">
      {([["Deploy", Rocket, "🚀"], ["Make private", Lock, "🔒"], ["Notify me", Bell, "🔔"]] as const).map(([label, Icon, face]) =>
        emoji ? (
          <Button key={label} variant="secondary">{`${face} ${label}`}</Button>
        ) : (
          <Button key={label} variant="secondary" leadingIcon={Icon}>{label}</Button>
        ),
      )}
    </div>
  );
}

const noEmojiIcons: Drawing = {
  dont: "3 buttons with a rocket, a lock and a bell emoji",
  do: "the same buttons with icons from 1 set",
  Dont: () => <IconButtons emoji />,
  Do: () => <IconButtons />,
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
  "ff/focus-ring-room": drawn(focusRingRoom),
  "ff/accent-token": drawn(accent),
  "ff/state-fills": drawn(stateFills),
  "ff/icon-tooltip": drawn(iconTooltip),
  "ff/touch-fields": drawn(touchFields),
  "ff/no-browser-popups": drawn(browserPopup),
  "ff/native-pickers": drawn(nativePickers),
  "ff/elevated-panels": drawn(elevated),
  "ff/shape-radius": drawn(radiusSetting),
  "ff/key-cap": drawn(keyCap),
  "ff/one-hover": HoverExample,
  "ff/one-icon-set": drawn(iconSet),
  "ff/spacing-scale": drawn(spacingScale),
  "ff/gap-not-margins": drawn(containerGap),
  "ff/no-negative-margins": drawn(pulledUp),
  "ff/no-spacers": drawn(noSpacers),
  "ff/current-page": drawn(currentPage),
  "ff/real-links": drawn(realLinks),
  "ff/no-page-reload": drawn(noReload),
  "ff/real-back": drawn(realBack),
  "ff/named-menus": drawn(namedMenus),
  "ff/skeletons": drawn(skeletons),
  "ff/button-loading": drawn(buttonLoading),
  "ff/image-size": drawn(imageSize),
  "ff/icon-imports": drawn(iconImports),
  "ff/scroll-fade": drawn(scrollFade),
  "ff/isolate-blends": drawn(isolateBlends),
  "ff/field-label": drawn(fieldLabel),
  "ff/allow-zoom": drawn(allowZoom),
  "ff/one-primary": drawn(onePrimary),
  "ff/screen-height": drawn(screenHeight),
  "ff/layers": drawn(layers),
  "ff/no-emoji-icons": drawn(noEmojiIcons),
  "ff/swap-together": drawn(swapTogether),
  "ff/icon-stroke": drawn(iconStroke),
};
