"use client";

import { forwardRef, useEffect, useRef, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { KeyCap, type KeyCapProps } from "@/lib/key-cap";
import {
  formatShortcut,
  hasModifier,
  matchesShortcut,
  parseShortcut,
  useIsMac,
} from "@/lib/shortcut";

// ---------------------------------------------------------------------------
// Kbd draws keys; KbdGroup draws a combo in the library's shortcut syntax and
// adapts it to the platform ("mod+k" is ⌘K on a Mac, Ctrl K elsewhere);
// useKeyboardShortcut listens for the same string. Every cap is the one
// KeyCap look, so a shortcut reads the same in a tooltip, a menu or prose.
// ---------------------------------------------------------------------------

type KbdProps = KeyCapProps;

/** One key. */
const Kbd = forwardRef<HTMLElement, KbdProps>((props, ref) => <KeyCap ref={ref} {...props} />);
Kbd.displayName = "Kbd";

interface KbdGroupProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  /** The combo: "mod+shift+p" (platform aware), a pre-drawn "⌘⇧P", or the
   *  caps as an array (["Page Up"]) drawn as given. */
  keys: string | readonly string[];
  tone?: KeyCapProps["tone"];
}

/** A combo, one cap per key, 2px apart. */
const KbdGroup = forwardRef<HTMLElement, KbdGroupProps>(
  ({ keys, tone, className, ...props }, ref) => {
    const mac = useIsMac();
    const caps = typeof keys === "string" ? formatShortcut(keys, mac) : keys;
    return (
      <span
        ref={ref}
        className={cn("inline-flex shrink-0 items-center gap-0.5", className)}
        {...props}
      >
        {caps.map((key, i) => (
          // The server draws ⌘ unless a ShortcutPlatform says otherwise, so
          // a Windows visitor's first render may differ by one glyph.
          <KeyCap key={`${key}-${i}`} tone={tone} suppressHydrationWarning>
            {key}
          </KeyCap>
        ))}
      </span>
    );
  }
);
KbdGroup.displayName = "KbdGroup";

interface UseKeyboardShortcutOptions {
  /** Off while false. Default true. */
  enabled?: boolean;
  /** Listen only while focus is inside this element. Without it the combo
   *  answers anywhere on the page, except inside a region marked
   *  `data-keyboard-scope` (an embedded demo), whose keys stay its own. */
  scope?: RefObject<HTMLElement | null>;
  /** Fire while a key is held down and repeating. Default false. */
  repeat?: boolean;
}

/** Calls `handler` when the combo is pressed. A combo with a modifier
 *  ("mod+s") fires in text fields too; a bare key ("/") stays out of them so
 *  typing never triggers it. The browser's default for the combo is
 *  prevented. */
function useKeyboardShortcut(
  shortcut: string | null,
  handler: (event: KeyboardEvent) => void,
  { enabled = true, scope, repeat = false }: UseKeyboardShortcutOptions = {}
) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled || !shortcut) return;
    const parsed = parseShortcut(shortcut);
    if (parsed.key === "") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.repeat && !repeat)) return;
      if (!matchesShortcut(e, parsed)) return;
      if (!hasModifier(parsed) && isEditable(e.target)) return;
      const active = document.activeElement;
      const scopeEl = scope?.current;
      if (scopeEl) {
        if (!scopeEl.contains(active)) return;
      } else if (active?.closest("[data-keyboard-scope]")) {
        return;
      }
      e.preventDefault();
      handlerRef.current(e);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcut, enabled, scope, repeat]);
}

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable
  );
}

export { Kbd, KbdGroup, useKeyboardShortcut };
export type { KbdProps, KbdGroupProps, UseKeyboardShortcutOptions };
