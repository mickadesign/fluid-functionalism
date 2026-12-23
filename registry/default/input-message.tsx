"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent as ReactDragEvent,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { AnimatePresence, motion, Reorder, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { KeyCap } from "@/lib/key-cap";
import { fontWeights } from "@/lib/font-weight";
import { spring } from "@/lib/springs";
import { omit } from "@/lib/omit";
import { nestedRadius, useShape } from "@/lib/shape-context";
import { SizeProvider, useSize, fieldTouchClass, type SizeVariant } from "@/lib/size-context";
import { useIcons } from "@/lib/icon-context";
import { surfaceClasses } from "@/lib/surface-classes";
import { SurfaceProvider } from "@/lib/surface-context";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FileThumbnail } from "@/registry/default/file-thumbnail";
import { Button } from "@/registry/radix/button";
import { Tooltip, TooltipGroup } from "@/registry/radix/tooltip";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Measured layout height for one of the composer's collapsible regions
 * (attachments, queue, suggestions).
 *
 * These animate to a self-measured PIXEL height rather than `height: "auto"`:
 * framer resolves an "auto" target from the element's *visual* (transformed)
 * size, so under a scaled ancestor — the /demo card scales its slide — the
 * region springs out to scale× its real height and snaps back when "auto"
 * lands, which reads as the region ballooning and then correcting. Same
 * treatment as Accordion's content height.
 *
 * Returns a ref for the region's CONTENT element. The height it reports is the
 * clipping parent's scrollHeight, so inner margins count (the parent's
 * overflow-hidden makes it a block formatting context, so they don't collapse
 * out) and the value stays correct while the animated height is mid-flight.
 * Observing the child rather than the parent keeps the ResizeObserver out of a
 * feedback loop with that animation.
 */
function useRegionHeight() {
  const roRef = useRef<ResizeObserver | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    roRef.current?.disconnect();
    roRef.current = null;
    if (!el) return;
    const sync = () => {
      const next = el.parentElement?.scrollHeight ?? el.offsetHeight;
      if (next > 0) setHeight(next);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    roRef.current = ro;
  }, []);
  return [ref, height] as const;
}

// Touch devices have no hover, so hover-revealed affordances (like a queued
// row's × button) would never appear. `(hover: none)` flags those so they can
// be shown persistently instead. SSR-safe: starts false, resolves on mount.
function useIsTouch() {
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: none)");
    const update = () => setIsTouch(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isTouch;
}

const DEFAULT_ACCEPT = "image/png,image/jpeg,application/pdf";

// Queue item keys. A counter with a time prefix is unique within a page and,
// unlike the Web Crypto UUID helper, also works on plain-HTTP origins.
let queuedMessageCount = 0;
const nextQueuedId = () => `q-${Date.now().toString(36)}-${(queuedMessageCount++).toString(36)}`;

interface InputMessageSlotContext {
  /** Opens the native file picker via the hidden `<input type="file">`.
   *  Pass `acceptOverride` (e.g. `"image/*"`) to scope the picker to a
   *  subset of the component's accept types just for this invocation. */
  openFilePicker: (acceptOverride?: string) => void;
  /** Currently-attached files (controlled). */
  files: File[];
}

type InputMessageSlot =
  | ReactNode
  | ((ctx: InputMessageSlotContext) => ReactNode);

/** Renders a slot. A function slot is called here, in its own component,
 *  so InputMessage's render never hands consumer code the context's
 *  ref-reading callbacks (openFilePicker) mid-render. */
function InputMessageSlotContent({
  slot,
  ctx,
}: {
  slot: InputMessageSlot;
  ctx: InputMessageSlotContext;
}) {
  return <>{typeof slot === "function" ? slot(ctx) : slot}</>;
}

/** A message held in the queue while the assistant is responding. Carries the
 *  trimmed text plus a snapshot of the files attached when it was queued, so
 *  double-click-to-edit can restore both. `id` is a stable key minted on enqueue. */
interface QueuedMessage {
  id: string;
  text: string;
  files: File[];
}

interface InputMessageProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** Step on the size ladder. Wins over the surrounding SizeProvider and
   *  propagates to the composer's rows, buttons and queued messages. */
  size?: SizeVariant;
  /** Controlled textarea value. */
  value: string;
  /** Called with the new value on every textarea change. */
  onValueChange: (value: string) => void;
  /** Fired when the user submits (Enter or the send button) and when a queued
   *  message auto-dispatches. Receives the trimmed value, the attached files,
   *  and — for auto-dispatched queue items — `meta.queuedId` (the originating
   *  QueuedMessage id), so a consumer can e.g. morph the queued item into the
   *  sent message via a shared-layout (`layoutId`) transition. */
  onSend?: (
    value: string,
    files: File[],
    meta?: { queuedId?: string }
  ) => void;
  /** Placeholder text shown when the value is empty. */
  placeholder?: string;
  /** Content rendered in the bottom-left action area. Can be a function that
   *  receives `{ openFilePicker, files }` to wire an attach button. */
  leftSlot?: InputMessageSlot;
  /** Content rendered in the bottom-right action area, before the built-in
   *  send button. Same render-fn shape as leftSlot. */
  rightSlot?: InputMessageSlot;
  /** Disables the textarea, send button, and drag-and-drop. */
  disabled?: boolean;
  /** Minimum visible rows before the textarea grows. */
  minRows?: number;
  /** Maximum visible rows before the textarea starts to scroll. */
  maxRows?: number;
  /** When false, clicking the surrounding container won't refocus the textarea. */
  clickToFocus?: boolean;
  /** Accessible label for the send button. */
  sendLabel?: string;
  /** Controlled list of attached files. When undefined, attachment behavior
   *  is disabled (no drag-drop, no file input). */
  files?: File[];
  /** Called when files are added (drag-drop or picker) or removed. */
  onFilesChange?: (files: File[]) => void;
  /** Accepted MIME types as a comma-separated string. Defaults to PNG / JPEG / PDF. */
  accept?: string;
  /** Maximum number of files. Extra files are dropped when the limit is exceeded. */
  maxFiles?: number;
  /** Side of each preview tile in pixels. Defaults to 80. */
  filePreviewSize?: number;
  /** Extra props forwarded to the underlying textarea. */
  textareaProps?: Omit<
    TextareaHTMLAttributes<HTMLTextAreaElement>,
    "value" | "onChange" | "onKeyDown" | "disabled" | "placeholder"
  >;
  /** Assistant response state. While it is busy (`"streaming"`, or
   *  `"submitted"`: sent, nothing back yet), the send button becomes a Stop
   *  control (empty draft) or a Queue action (non-empty draft); when it goes
   *  back to `"idle"` or `"ready"` the next queued message auto-dispatches via
   *  `onSend`. `"error"` is not busy and holds the queue: a failed reply never
   *  sends the next message by itself. Clearing the error (back to `"idle"`
   *  or `"ready"`) releases it, so queued messages still go out in order. The 4 values of the AI SDK's `useChat`
   *  status pass straight through. Leave undefined to keep the legacy
   *  send-immediately behavior. */
  status?: "idle" | "streaming" | "submitted" | "ready" | "error";
  /** Fired when the Stop control is pressed (streaming, empty draft). The
   *  consumer should halt the current response and flip `status` to `"idle"`,
   *  which immediately dispatches the next queued message. */
  onStop?: () => void;
  /** Controlled queue of pending messages. Requires `status` to be controlled. */
  queue?: QueuedMessage[];
  /** Called when the queue changes (enqueue, edit, delete, reorder, dispatch). */
  onQueueChange?: (queue: QueuedMessage[]) => void;
  /** Render the built-in reorderable queue rows above the textarea. Set to
   *  `false` to suppress them and render the queue yourself (e.g. as full-width
   *  rows above the composer) — enqueue + auto-dispatch still run. */
  showQueue?: boolean;
  /** Previously-sent messages, oldest first. When the textarea is focused,
   *  ArrowUp (caret on the first line) recalls the previous one and walks
   *  backward through history; ArrowDown (caret on the last line) walks forward
   *  toward the in-progress draft. Editing or sending exits history mode. */
  history?: string[];
  /** Suggested prompt rendered as the placeholder (with a Tab keycap) while
   *  the draft is empty. Pressing Tab fills it into the composer — it doesn't
   *  send. Takes precedence over `placeholder`. */
  placeholderSuggestion?: string;
  /** Suggested prompts listed under the action bar while the draft is empty.
   *  ArrowDown moves a highlight into the list (focus stays in the textarea),
   *  ArrowUp walks back up and out, Enter or click fills the highlighted
   *  prompt into the composer. Typing collapses the list. */
  suggestions?: string[];
}

// ─── File preview tile ────────────────────────────────────────────────────
// Composer-row tile: a FileThumbnail wrapped with enter/exit motion and a
// hover-revealed remove (×) button.
interface FilePreviewTileProps {
  file: File;
  onRemove: () => void;
  size: number;
  isTouch: boolean;
}

function FilePreviewTile({ file, onRemove, size, isTouch }: FilePreviewTileProps) {
  const icons = useIcons();
  const XIcon = icons.x;
  const shape = useShape();
  // The tile sits 8px inside the composer's container edge. Derive its curve
  // from that actual inset instead of reusing the popup-specific 4px pair.
  const radius = nestedRadius(shape.containerRadius, 8);

  return (
    <motion.div
      // `layout` animates sibling tiles into the gap when one is removed.
      // Enter: spring.fast (0.08s) — the small-state-flip tier per motion-guidelines.md.
      // Exit: 0.06s linear — "exits should be slightly faster than enter",
      // matches CheckboxGroup's hover-bg pattern.
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: spring.fast.exit }}
      transition={spring.fast}
      // `cursor-default` opts out of the parent's `cursor-text` so hovering
      // a preview tile doesn't look like it'll land in the textarea.
      className="relative shrink-0 cursor-default group/tile"
    >
      <FileThumbnail file={file} size={size} radius={radius} />
      <Tooltip content="Remove" side="top">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove ${file.name}`}
          // A dark circle and white X whatever the theme: the close badge
          // reads as a "delete affordance" over arbitrary image/PDF content,
          // so it keeps one contrast instead of flipping with the surface.
          // Black and white, not theme tokens, because the media under it
          // has no theme.
          className={cn(
            "absolute top-1 right-1 w-5 h-5 rounded-full bg-black/90 text-white transition-opacity duration-80 flex items-center justify-center cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]",
            // The 20px badge takes taps across a 32px square (a pseudo-element
            // that stays inside the tile's corner).
            "before:absolute before:-inset-1.5",
            // Hover devices reveal × on tile-hover; touch has no hover, so keep
            // it persistently visible there. While hidden it must not take
            // taps meant for the thumbnail.
            isTouch
              ? "opacity-100"
              : "pointer-events-none opacity-0 group-hover/tile:pointer-events-auto group-hover/tile:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
          )}
        >
          <XIcon size={12} strokeWidth={2} />
        </button>
      </Tooltip>
    </motion.div>
  );
}

// ─── Queued message row ───────────────────────────────────────────────────
// A pending message in the queue: a recessed, draggable row that reads as
// "staged, not live". Double-click (or Enter/F2) edits it back into the
// composer; the hover-revealed × (or Delete) removes it; drag — or Alt+↑/↓ —
// reorders. Top of the list is next to dispatch.
interface QueuedRowProps {
  item: QueuedMessage;
  index: number;
  total: number;
  reduceMotion: boolean;
  isTouch: boolean;
  onEdit: (item: QueuedMessage) => void;
  onRemove: (item: QueuedMessage) => void;
  onMove: (item: QueuedMessage, dir: -1 | 1) => void;
}

function QueuedRow({
  item,
  index,
  total,
  reduceMotion,
  isTouch,
  onEdit,
  onRemove,
  onMove,
}: QueuedRowProps) {
  const icons = useIcons();
  const XIcon = icons.x;
  const ImageIcon = icons.image;
  const compactStep = useSize().variant === "compact";
  const fileCount = item.files.length;
  const label =
    item.text || `${fileCount} attachment${fileCount === 1 ? "" : "s"}`;

  return (
    <Reorder.Item
      value={item}
      layout
      // Enter: spring-fast chip category. Exit slightly faster (0.06s linear),
      // per motion-guidelines.md. Reduced-motion drops the scale.
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={
        reduceMotion
          ? { opacity: 0 }
          : { opacity: 0, scale: 0.97, transition: spring.fast.exit }
      }
      transition={spring.fast}
      aria-label={`Queued message ${index + 1} of ${total}: ${label}`}
      tabIndex={0}
      onDoubleClick={() => onEdit(item)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "F2") {
          e.preventDefault();
          onEdit(item);
        } else if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          onRemove(item);
        } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          onMove(item, e.key === "ArrowUp" ? -1 : 1);
        }
      }}
      className={cn(
        // Fixed height (was py-1.5 around a 19.5px line box ≈ 31.5px) so the
        // text-box trim on the label doesn't shrink the row.
        "group/qrow flex items-center gap-2 rounded-lg bg-muted",
        compactStep
          ? "h-7 px-2 text-[length:var(--fs-body-compact,12px)] leading-[var(--lh-body-compact,18px)]"
          : "h-8 px-2.5 text-[length:var(--fs-body,13px)] leading-[var(--lh-body,20px)]",
        "text-foreground select-none outline-none",
        "cursor-grab active:cursor-grabbing",
        "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
      )}
      style={{ fontVariationSettings: fontWeights.normal }}
    >
      {fileCount > 0 && (
        <span className="flex shrink-0 items-center gap-0.5 text-muted-foreground">
          <ImageIcon size={13} />
          {item.text && <span className="tabular-nums">{fileCount}</span>}
        </span>
      )}
      {/* py-1/-my-1 keeps truncate's overflow:hidden from clipping
          ascenders/descenders outside the trimmed box. */}
      <span className="min-w-0 flex-1 truncate [text-box:trim-both_cap_alphabetic] py-1 -my-1">{label}</span>
      <Tooltip content="Remove" side="top">
        <button
          type="button"
          // Stop the pointer-down from starting a Reorder drag, and the click
          // from bubbling to the row's double-click/edit handler.
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(item);
          }}
          aria-label={`Remove queued message: ${label}`}
          className={cn(
            "relative shrink-0 flex h-5 w-5 items-center justify-center rounded-full",
            "text-muted-foreground hover:text-foreground hover:bg-hover",
            // A 32px target that stays inside the row's padding.
            "before:absolute before:-inset-1.5",
            // Hover devices reveal × on row-hover; touch has no hover, so keep
            // it persistently visible there.
            isTouch
              ? "opacity-100"
              : "opacity-0 group-hover/qrow:opacity-100 focus-visible:opacity-100",
            "transition-opacity duration-80 cursor-pointer outline-none",
            "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"
          )}
        >
          <XIcon size={13} strokeWidth={2} />
        </button>
      </Tooltip>
    </Reorder.Item>
  );
}

// ─── Suggestion row ───────────────────────────────────────────────────────
// A suggested prompt in the listbox under the action bar. Registers itself
// with the fluid-hover system in an effect (MenuItem's pattern — an
// inline ref callback would re-register every render and keep the hook's
// measurement pass from ever settling). The highlight itself is the parent's
// sliding overlay, so the row only recolors its text when active.
interface SuggestionRowProps {
  text: string;
  index: number;
  active: boolean;
  /** Show a ↓ keycap hint in the icon slot — the first row displays it while
   *  no row is highlighted, signposting that ArrowDown enters the list. */
  keyHint: boolean;
  optionId: string;
  registerItem: (index: number, element: HTMLElement | null) => void;
  onSelect: () => void;
}

function SuggestionRow({
  text,
  index,
  active,
  keyHint,
  optionId,
  registerItem,
  onSelect,
}: SuggestionRowProps) {
  const icons = useIcons();
  const EnterIcon = icons["corner-down-left"];
  const ArrowDownIcon = icons["arrow-down"];
  const compactStep = useSize().variant === "compact";
  const ref = useRef<HTMLDivElement>(null);

  useRegisterFluidHoverItem(registerItem, index, ref);

  return (
    <div
      ref={ref}
      id={optionId}
      role="option"
      aria-selected={active}
      onClick={onSelect}
      className={cn(
        "relative flex cursor-pointer items-center gap-2",
        // Text size mirrors the composer's textarea/placeholder (the rows
        // read as prompt candidates, not metadata); heights follow the
        // QueuedRow step ladder.
        compactStep ? "h-7 px-2 text-[length:var(--fs-subtitle-compact,13px)] leading-[var(--lh-subtitle-compact,18px)]" : "h-8 px-2.5 text-[length:var(--fs-subtitle,14px)] leading-[var(--lh-subtitle,20px)]",
        "text-muted-foreground transition-colors duration-80",
        active && "text-foreground"
      )}
      style={{ fontVariationSettings: fontWeights.normal }}
    >
      {/* py-1/-my-1 keeps truncate's overflow:hidden from clipping
          ascenders/descenders outside the trimmed box. */}
      <span className="min-w-0 flex-1 truncate [text-box:trim-both_cap_alphabetic] py-1 -my-1">
        {text}
      </span>
      {/* One icon slot: ↵ on the highlighted row; on the first row a muted ↓
          takes the same slot while nothing is highlighted, signposting the
          keyboard path into the list. */}
      {!active && keyHint ? (
        <ArrowDownIcon
          size={13}
          className="shrink-0 text-muted-foreground transition-opacity duration-80"
        />
      ) : (
        <EnterIcon
          size={13}
          className={cn(
            "shrink-0 transition-opacity duration-80",
            active ? "opacity-100" : "opacity-0"
          )}
        />
      )}
    </div>
  );
}

// ─── InputMessage ─────────────────────────────────────────────────────────

const InputMessage = forwardRef<HTMLDivElement, InputMessageProps>(
  (
    {
      size,
      value,
      onValueChange,
      onSend,
      placeholder = "Ask me anything…",
      leftSlot,
      rightSlot,
      disabled,
      minRows = 1,
      maxRows = 8,
      clickToFocus = true,
      sendLabel = "Send",
      files,
      onFilesChange,
      accept = DEFAULT_ACCEPT,
      maxFiles,
      filePreviewSize = 80,
      textareaProps,
      status,
      onStop,
      queue,
      onQueueChange,
      showQueue = true,
      history = [],
      placeholderSuggestion,
      suggestions,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const shape = useShape();
    const compactStep = useSize(size).variant === "compact";
    const icons = useIcons();
    const ArrowUpIcon = icons["arrow-up"];
    const reduceMotion = useReducedMotion() ?? false;
    const isTouch = useIsTouch();

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [focusVisible, setFocusVisible] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [hovered, setHovered] = useState(false);

    // Split out onFocus/onBlur so the rest-spread onto the textarea can't
    // clobber the composed handlers below, and className so it merges with
    // the field's own classes instead of replacing them.
    const {
      "aria-describedby": textareaDescribedBy,
      className: textareaClassName,
      ...textareaRest
    } = textareaProps ?? {};
    const restTextareaProps = omit(textareaRest, ["onFocus", "onBlur"]);

    const filesArr = useMemo(() => files ?? [], [files]);
    const supportsFiles = onFilesChange !== undefined;

    // Queue is active only when both the status is controlled and a change
    // handler is wired — same opt-in shape as `supportsFiles`.
    const queueArr = useMemo(() => queue ?? [], [queue]);
    // Always-current view of the queue, so enqueue/edit/remove/move read the
    // latest value even if a handler closure is stale (e.g. two submits land
    // before the controlled `queue` prop round-trips back).
    const queueRef = useRef(queueArr);
    useIsoLayoutEffect(() => {
      queueRef.current = queueArr;
    });
    const supportsQueue = status !== undefined && onQueueChange !== undefined;
    // Busy: a reply is on its way or arriving.
    const streaming = status === "streaming" || status === "submitted";
    const [liveMsg, setLiveMsg] = useState("");

    // Sent-message history navigation (readline-style). `historyIndex` is null
    // when not browsing; `draftBeforeHistory` stashes the in-progress text so
    // ArrowDown past the newest entry restores it.
    const [historyIndex, setHistoryIndex] = useState<number | null>(null);
    const draftBeforeHistory = useRef("");

    // Suggested prompts. The list only shows while the draft is empty, and
    // `activeSuggestion` is the highlighted row — focus never leaves the
    // textarea (aria-activedescendant points at the highlighted option).
    // Highlight state lives in the fluid-hover system so pointer and
    // keyboard drive the same sliding bg-hover overlay (Dropdown's pattern):
    // mouse movement resolves the nearest row, ↓/↑ set the index directly.
    const suggestionsArr = useMemo(() => suggestions ?? [], [suggestions]);
    const suggestionsOpen = suggestionsArr.length > 0 && value === "";
    const suggestionListRef = useRef<HTMLDivElement>(null);
    // Pixel heights for the three collapsible regions (see useRegionHeight).
    const [filesRegionRef, filesRegionHeight] = useRegionHeight();
    const [queueRegionRef, queueRegionHeight] = useRegionHeight();
    const [suggestionsRegionRef, suggestionsRegionHeight] = useRegionHeight();
    const suggestionHover = useFluidHover(suggestionListRef);
    const {
      activeIndex: activeSuggestion,
      setActiveIndex: setActiveSuggestion,
      handlers: suggestionHandlers,
      registerItem: registerSuggestion,
      remeasure,
    } = suggestionHover;

    // Rows stay registered while the list is closed, so their rects are from
    // a hidden layout: re-measure on open. The highlight waits for it.
    useEffect(() => {
      if (suggestionsOpen) remeasure();
    }, [suggestionsOpen, remeasure]);
    const suggestionListId = useId();
    const ghostHintId = useId();
    const showGhost =
      !!placeholderSuggestion && value === "" && !(dragOver && supportsFiles);

    useEffect(() => {
      if (!suggestionsOpen) setActiveSuggestion(null);
    }, [suggestionsOpen, setActiveSuggestion]);

    // Fill a suggested prompt into the composer (Tab / Enter / click). Fills
    // only — the user still reviews and sends.
    const acceptSuggestion = useCallback(
      (text: string) => {
        setActiveSuggestion(null);
        setHistoryIndex(null);
        onValueChange(text);
        requestAnimationFrame(() => {
          const el = textareaRef.current;
          if (!el) return;
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        });
      },
      [onValueChange, setActiveSuggestion]
    );

    // Parsed line-height, cached per textarea element — getComputedStyle on
    // every keystroke is needless work when the value only changes with font
    // or zoom changes.
    const lineHeightCache = useRef<{ el: HTMLTextAreaElement; value: number } | null>(null);

    const resizeTextarea = useCallback(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = "auto";
      let cache = lineHeightCache.current;
      if (!cache || cache.el !== el) {
        const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
        cache = { el, value: Number.isNaN(lineHeight) ? 20 : lineHeight };
        lineHeightCache.current = cache;
      }
      const min = cache.value * minRows;
      const max = cache.value * maxRows;
      const next = Math.min(Math.max(el.scrollHeight, min), max);
      el.style.height = `${next}px`;
      el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
    }, [minRows, maxRows]);

    useIsoLayoutEffect(() => {
      resizeTextarea();
    }, [value, resizeTextarea]);

    // Re-measure when the textarea's width changes. The mount-time pass can
    // run while an ancestor is still laid out at (near-)zero width — the
    // wrapped placeholder then reads as many lines and pins the height at
    // maxRows until the next value change. Width-gated so the observer
    // doesn't loop on its own height writes.
    useEffect(() => {
      const el = textareaRef.current;
      if (!el || typeof ResizeObserver === "undefined") return;
      let lastWidth = el.offsetWidth;
      const ro = new ResizeObserver(() => {
        const width = el.offsetWidth;
        if (width === lastWidth) return;
        lastWidth = width;
        resizeTextarea();
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [resizeTextarea]);

    const trimmed = value.trim();
    const canSend = !disabled && (trimmed.length > 0 || filesArr.length > 0);

    // Edge = the box-shadow's 1px ring, recoloured in place per state so the
    // stroke gains contrast without ever appearing to thicken (no second
    // border band layered beside it). The drop (`0 1px 1px`) is kept so the
    // composer holds its lift across states. Applied inline (not via a Tailwind
    // `shadow-*` utility, which mangles multi-layer arbitrary values) with the
    // precedence drag > focus > hover; when none are active, the className's
    // `shadow-surface-2` supplies the resting edge.
    const EDGE_DROP = "0 1px 1px -0.5px var(--shadow-color)";
    const edgeShadow = dragOver
      ? `0 0 0 1px var(--fluid-accent, #6B97FF), ${EDGE_DROP}`
      : focusVisible
        ? `0 0 0 1px color-mix(in oklab, var(--foreground) 20%, transparent), ${EDGE_DROP}`
        : hovered && clickToFocus && !disabled
          ? `0 0 0 1px var(--border), ${EDGE_DROP}`
          : undefined;

    const handleSend = useCallback(() => {
      if (!canSend) return;
      setHistoryIndex(null);
      // While the assistant is streaming, a submit enqueues instead of sending:
      // snapshot the draft (text + currently-attached files) into a queue item,
      // then clear the composer and keep focus.
      if (streaming && supportsQueue) {
        const item: QueuedMessage = {
          id: nextQueuedId(),
          text: trimmed,
          files: filesArr,
        };
        onQueueChange?.([...queueRef.current, item]);
        onValueChange("");
        if (supportsFiles) onFilesChange?.([]);
        requestAnimationFrame(() => textareaRef.current?.focus());
        return;
      }
      onSend?.(trimmed, filesArr);
    }, [
      canSend,
      streaming,
      supportsQueue,
      onSend,
      trimmed,
      filesArr,
      onQueueChange,
      onValueChange,
      supportsFiles,
      onFilesChange,
    ]);

    const handleStop = useCallback(() => onStop?.(), [onStop]);

    // Auto-dispatch: on the streaming → idle edge (whether the response
    // finished on its own or the user pressed Stop), fire the head of the
    // queue and drop it. The consumer is expected to set status back to
    // "streaming" inside onSend, which re-arms this for the next item.
    const prevBusyRef = useRef(streaming);
    const prevStatusRef = useRef(status);
    useEffect(() => {
      const wasBusy = prevBusyRef.current;
      const wasError = prevStatusRef.current === "error";
      prevBusyRef.current = streaming;
      prevStatusRef.current = status;
      if (!supportsQueue) return;
      // Released when a reply ends, and when an error is cleared: otherwise
      // the queue stayed parked after an error and the next typed message
      // went out ahead of the older queued ones.
      const released =
        !streaming && status !== "error" && (wasBusy || wasError);
      if (released && queueArr.length > 0) {
        const [next, ...rest] = queueArr;
        onQueueChange?.(rest);
        onSend?.(next.text, next.files, { queuedId: next.id });
        setLiveMsg(
          `Message sent.${rest.length ? ` ${rest.length} still queued.` : ""}`
        );
      }
    }, [status, streaming, supportsQueue, queueArr, onQueueChange, onSend]);

    // ── Queue item actions ────────────────────────────────────────────
    const editQueued = useCallback(
      (item: QueuedMessage) => {
        if (!supportsQueue) return;
        // Silent replace: pull the item out of the queue into the composer,
        // overwriting any current draft. Re-sending re-queues it to the end.
        setHistoryIndex(null);
        onValueChange(item.text);
        if (supportsFiles) {
          onFilesChange?.(
            maxFiles != null ? item.files.slice(0, maxFiles) : item.files
          );
        }
        onQueueChange?.(queueRef.current.filter((q) => q.id !== item.id));
        requestAnimationFrame(() => {
          const el = textareaRef.current;
          if (!el) return;
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        });
      },
      [
        supportsQueue,
        supportsFiles,
        onValueChange,
        onFilesChange,
        maxFiles,
        onQueueChange,
      ]
    );

    const removeQueued = useCallback(
      (item: QueuedMessage) =>
        onQueueChange?.(queueRef.current.filter((q) => q.id !== item.id)),
      [onQueueChange]
    );

    const moveQueued = useCallback(
      (item: QueuedMessage, dir: -1 | 1) => {
        const cur = queueRef.current;
        const i = cur.findIndex((q) => q.id === item.id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= cur.length) return;
        const next = [...cur];
        [next[i], next[j]] = [next[j], next[i]];
        onQueueChange?.(next);
      },
      [onQueueChange]
    );

    // Send button morph: Stop (streaming + empty draft) → Queue (streaming +
    // draft) → Send (idle). Send and Queue share the arrow-up glyph; only the
    // Stop⇄arrow swap animates.
    const buttonMode: "send" | "queue" | "stop" = !streaming
      ? "send"
      : canSend && supportsQueue
        ? "queue"
        : onStop
          ? "stop"
          : "send";
    const buttonLabel =
      buttonMode === "stop"
        ? "Stop"
        : buttonMode === "queue"
          ? "Queue message"
          : sendLabel;

    const setCaretEnd = useCallback(() => {
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) el.setSelectionRange(el.value.length, el.value.length);
      });
    }, []);

    const handleKeyDown = useCallback(
      (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
        if (e.nativeEvent.isComposing) return;

        // Suggested prompts: plain ArrowDown moves the highlight into / down
        // the list, ArrowUp walks it back up (then out, returning to plain
        // textarea behavior), Enter fills the highlighted prompt, Escape
        // drops the highlight. With no highlight, ArrowUp still falls through
        // to history recall below.
        if (
          suggestionsOpen &&
          !e.shiftKey &&
          !e.altKey &&
          !e.metaKey &&
          !e.ctrlKey
        ) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveSuggestion((prev) =>
              prev == null ? 0 : Math.min(prev + 1, suggestionsArr.length - 1)
            );
            return;
          }
          if (activeSuggestion != null) {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveSuggestion(
                activeSuggestion === 0 ? null : activeSuggestion - 1
              );
              return;
            }
            if (e.key === "Enter") {
              e.preventDefault();
              acceptSuggestion(suggestionsArr[activeSuggestion]);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              setActiveSuggestion(null);
              return;
            }
          }
        }

        // Tab fills the suggested placeholder prompt into the empty composer
        // (Shift+Tab still moves focus backward, and once the draft is
        // non-empty Tab resumes normal focus traversal).
        if (
          e.key === "Tab" &&
          !e.shiftKey &&
          placeholderSuggestion &&
          value === ""
        ) {
          e.preventDefault();
          acceptSuggestion(placeholderSuggestion);
          return;
        }

        // Readline-style history. Only plain ArrowUp/ArrowDown navigate (no
        // modifiers), and only when the caret is on the first/last line so
        // multi-line editing still works normally.
        if (
          history.length > 0 &&
          (e.key === "ArrowUp" || e.key === "ArrowDown") &&
          !e.shiftKey &&
          !e.altKey &&
          !e.metaKey &&
          !e.ctrlKey
        ) {
          const el = e.currentTarget;
          const caret = el.selectionStart ?? 0;
          const end = el.selectionEnd ?? caret;
          if (e.key === "ArrowUp" && !value.slice(0, caret).includes("\n")) {
            const start = historyIndex == null ? history.length : historyIndex;
            if (start > 0) {
              e.preventDefault();
              if (historyIndex == null) draftBeforeHistory.current = value;
              const ni = start - 1;
              setHistoryIndex(ni);
              onValueChange(history[ni]);
              setCaretEnd();
            }
            return;
          }
          if (
            e.key === "ArrowDown" &&
            historyIndex != null &&
            !value.slice(end).includes("\n")
          ) {
            e.preventDefault();
            const ni = historyIndex + 1;
            if (ni >= history.length) {
              setHistoryIndex(null);
              onValueChange(draftBeforeHistory.current);
            } else {
              setHistoryIndex(ni);
              onValueChange(history[ni]);
            }
            setCaretEnd();
            return;
          }
        }

        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          handleSend();
        }
      },
      [
        history,
        value,
        historyIndex,
        onValueChange,
        setCaretEnd,
        handleSend,
        suggestionsOpen,
        suggestionsArr,
        activeSuggestion,
        setActiveSuggestion,
        acceptSuggestion,
        placeholderSuggestion,
      ]
    );

    const handleContainerMouseDown = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (!clickToFocus || disabled) return;
        const target = e.target as HTMLElement;
        if (target === textareaRef.current) return;
        if (
          target.closest(
            'button, a, input, select, textarea, [contenteditable], [role="button"], [data-im-queue]'
          )
        ) {
          return;
        }
        e.preventDefault();
        textareaRef.current?.focus();
      },
      [clickToFocus, disabled]
    );

    // ── File helpers ──────────────────────────────────────────────────
    const acceptTokens = useMemo(
      () => accept.split(",").map((s) => s.trim()).filter(Boolean),
      [accept]
    );

    const matchesAccept = useCallback(
      (file: File) =>
        // An empty accept, like the native attribute, takes any file.
        acceptTokens.length === 0 ||
        acceptTokens.some((token) => {
          if (token === "*/*") return true;
          if (token.endsWith("/*")) return file.type.startsWith(token.slice(0, -1));
          if (token.startsWith(".")) return file.name.toLowerCase().endsWith(token.toLowerCase());
          return file.type === token;
        }),
      [acceptTokens]
    );

    const addFiles = useCallback(
      (incoming: File[]) => {
        if (!onFilesChange) return;
        // Identity key for dedup: name + size + lastModified is unique enough
        // to catch "user dropped the same file twice" without false positives
        // on legitimately distinct files (different bytes ⇒ different size).
        const fingerprint = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;
        const existing = new Set(filesArr.map(fingerprint));
        const accepted: File[] = [];
        for (const f of incoming) {
          if (!matchesAccept(f)) continue;
          const fp = fingerprint(f);
          if (existing.has(fp)) continue;
          existing.add(fp);
          accepted.push(f);
        }
        if (!accepted.length) return;
        const next = [...filesArr, ...accepted];
        onFilesChange(maxFiles != null ? next.slice(0, maxFiles) : next);
      },
      [onFilesChange, filesArr, matchesAccept, maxFiles]
    );

    const removeFile = useCallback(
      (idx: number) => {
        if (!onFilesChange) return;
        onFilesChange(filesArr.filter((_, i) => i !== idx));
      },
      [onFilesChange, filesArr]
    );

    const openFilePicker = useCallback(
      (overrideAccept?: string) => {
        const el = fileInputRef.current;
        if (!el) return;
        // Temporarily narrow `accept` for this invocation (e.g. "image/*").
        // Reset after the click so subsequent native invocations still honor
        // the component-level accept.
        if (overrideAccept) {
          el.accept = overrideAccept;
          el.click();
          // Restore on next tick — the picker dialog reads `accept` synchronously.
          queueMicrotask(() => {
            if (fileInputRef.current) fileInputRef.current.accept = accept;
          });
          return;
        }
        el.click();
      },
      [accept]
    );

    // ── Slot rendering ────────────────────────────────────────────────
    const slotCtx = useMemo<InputMessageSlotContext>(
      () => ({ openFilePicker, files: filesArr }),
      [openFilePicker, filesArr]
    );
    const leftContent = <InputMessageSlotContent slot={leftSlot} ctx={slotCtx} />;
    const rightContent = <InputMessageSlotContent slot={rightSlot} ctx={slotCtx} />;

    // ── Drag-and-drop ────────────────────────────────────────────────
    const handleDragOver = useCallback(
      (e: ReactDragEvent<HTMLDivElement>) => {
        if (!supportsFiles || disabled) return;
        // Only treat as a file drag — text/HTML drags shouldn't trigger.
        if (!Array.from(e.dataTransfer.types).includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setDragOver(true);
      },
      [supportsFiles, disabled]
    );

    const handleDragLeave = useCallback(
      (e: ReactDragEvent<HTMLDivElement>) => {
        const wrapper = e.currentTarget;
        const next = e.relatedTarget as Node | null;
        if (next && wrapper.contains(next)) return;
        setDragOver(false);
      },
      []
    );

    const handleDrop = useCallback(
      (e: ReactDragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOver(false);
        if (!supportsFiles || disabled) return;
        addFiles(Array.from(e.dataTransfer.files));
      },
      [supportsFiles, disabled, addFiles]
    );

    const handleFileInputChange = useCallback(
      (e: ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        addFiles(Array.from(e.target.files));
        e.target.value = ""; // Allow re-selecting the same file.
      },
      [addFiles]
    );

    const composer = (
      <div
        ref={ref}
        onMouseDown={handleContainerMouseDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          // The edge is the box-shadow's hairline ring (from surface-2), not a
          // border. State changes recolor that same 1px ring in place rather
          // than layering a second colored border beside it — so hover / focus
          // bump *contrast* without ever appearing to thicken the stroke.
          "flex flex-col gap-1 p-2 transition-[box-shadow,color] duration-80",
          surfaceClasses(2, 2),
          shape.container,
          clickToFocus && !disabled && "cursor-text",
          disabled && "opacity-50 pointer-events-none",
          className
        )}
        style={edgeShadow ? { boxShadow: edgeShadow, ...style } : style}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        {...props}
      >
        <SurfaceProvider value={2}>
          {supportsFiles && (
            <input
              ref={fileInputRef}
              type="file"
              accept={accept}
              multiple={maxFiles == null || maxFiles > 1}
              className="hidden"
              onChange={handleFileInputChange}
              aria-hidden="true"
              tabIndex={-1}
            />
          )}

          {/* Attached files preview row — sits above the textarea.
              The outer motion.div animates the row's height (collapsing the
              whole component height) when files appear / disappear.
              The inner `mode="popLayout"` AnimatePresence pulls a removing
              tile out of layout flow so siblings can slide into the gap
              without fighting its exit anim. Keys are purely file-identity
              (no index) so removing the first file doesn't re-key — and
              remount — every surviving sibling. */}
          <AnimatePresence initial={false}>
            {filesArr.length > 0 && (
              <motion.div
                key="preview-row"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: filesRegionHeight ?? 0, opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ ...spring.moderate, bounce: 0 }}
                className="overflow-hidden"
              >
                <div ref={filesRegionRef} className="flex flex-wrap gap-2 pb-1">
                  {/* One "Remove" bubble glides from tile to tile. */}
                  <TooltipGroup>
                    <AnimatePresence initial={false} mode="popLayout">
                      {filesArr.map((file, i) => (
                        <FilePreviewTile
                          key={`${file.name}-${file.size}-${file.lastModified}`}
                          file={file}
                          onRemove={() => removeFile(i)}
                          size={filePreviewSize}
                          isTouch={isTouch}
                        />
                      ))}
                    </AnimatePresence>
                  </TooltipGroup>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Queued messages — reorderable rows above the textarea. The outer
              motion.div collapses the region height when the queue empties;
              the Reorder.Group handles drag-reorder (top = next to dispatch)
              and AnimatePresence handles per-row enter/exit. */}
          {supportsQueue && showQueue && (
            <AnimatePresence initial={false}>
              {queueArr.length > 0 && (
                <motion.div
                  key="queue-row"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: queueRegionHeight ?? 0, opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ ...spring.moderate, bounce: 0 }}
                  className="overflow-hidden"
                >
                  <Reorder.Group
                    ref={queueRegionRef}
                    axis="y"
                    values={queueArr}
                    onReorder={(next) => onQueueChange?.(next)}
                    data-im-queue
                    className="flex flex-col gap-1 pb-1"
                  >
                    <AnimatePresence initial={false}>
                      {queueArr.map((item, i) => (
                        <QueuedRow
                          key={item.id}
                          item={item}
                          index={i}
                          total={queueArr.length}
                          reduceMotion={reduceMotion}
                          isTouch={isTouch}
                          onEdit={editQueued}
                          onRemove={removeQueued}
                          onMove={moveQueued}
                        />
                      ))}
                    </AnimatePresence>
                  </Reorder.Group>
                </motion.div>
              )}
            </AnimatePresence>
          )}

          <div className="relative">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => {
                // Real typing exits history mode (recall sets the value
                // programmatically, which doesn't fire onChange) and drops
                // any suggestion highlight.
                setHistoryIndex(null);
                setActiveSuggestion(null);
                onValueChange(e.target.value);
              }}
              onKeyDown={handleKeyDown}
              // Compose the consumer's textareaProps handlers with the internal
              // focus-visible tracking (the spread below would otherwise
              // overwrite these).
              onFocus={(e) => {
                if (e.target.matches(":focus-visible")) setFocusVisible(true);
                textareaProps?.onFocus?.(e);
              }}
              onBlur={(e) => {
                setFocusVisible(false);
                setActiveSuggestion(null);
                textareaProps?.onBlur?.(e);
              }}
              placeholder={
                dragOver && supportsFiles
                  ? "Drop files here to add to chat"
                  : placeholderSuggestion
                    ? undefined // the ghost overlay below renders it
                    : placeholder
              }
              disabled={disabled}
              rows={minRows}
              aria-label={textareaProps?.["aria-label"] ?? "Message"}
              aria-describedby={
                [showGhost ? ghostHintId : null, textareaDescribedBy]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              aria-activedescendant={
                activeSuggestion != null
                  ? `${suggestionListId}-${activeSuggestion}`
                  : undefined
              }
              className={cn(
                "w-full resize-none rounded-none bg-transparent outline-none",
                "text-foreground placeholder:text-muted-foreground",
                compactStep
                  ? "text-[length:var(--fs-subtitle-compact,13px)] leading-[var(--lh-subtitle-compact,18px)] px-1.5 py-1.5"
                  : "text-[length:var(--fs-subtitle,14px)] leading-[var(--lh-subtitle,20px)] px-2 py-2",
                fieldTouchClass,
                textareaClassName
              )}
              style={{ fontVariationSettings: fontWeights.normal }}
              {...restTextareaProps}
            />
            {/* Ghost placeholder: the suggested prompt with a Tab keycap. A
                real overlay (not the native placeholder) so the keycap can
                render inline after the text; typography mirrors the textarea
                exactly so it sits where typed text will. */}
            {showGhost && (
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 overflow-hidden text-muted-foreground",
                  // Mirror the textarea's step typography exactly so the ghost
                  // sits where typed text will, 16px touch size included.
                  compactStep
                    ? "text-[length:var(--fs-subtitle-compact,13px)] leading-[var(--lh-subtitle-compact,18px)] px-1.5 py-1.5"
                    : "text-[length:var(--fs-subtitle,14px)] leading-[var(--lh-subtitle,20px)] px-2 py-2",
                  fieldTouchClass
                )}
                style={{ fontVariationSettings: fontWeights.normal }}
              >
                {/* One flex line: a suggestion longer than the field truncates
                    with an ellipsis instead of wrapping into the clip (the
                    overlay is inset-0 over a possibly single-row textarea),
                    and the Tab chip never gets cut. */}
                <span className="flex max-w-full items-center gap-1.5">
                  <span className="min-w-0 truncate">{placeholderSuggestion}</span>
                  <KeyCap className="-translate-y-px">Tab</KeyCap>
                </span>
              </div>
            )}
            {showGhost && (
              <span id={ghostHintId} className="sr-only">
                Suggested prompt: {placeholderSuggestion}. Press Tab to fill
                the composer with it.
              </span>
            )}
          </div>
          <div
            className={cn(
              "flex items-center justify-between",
              // The footer's controls sit one notch below the composer's step:
              // slot content is consumer-authored (usually sm/icon-sm pinned
              // Buttons), so the compact step scales any button in the row —
              // send button included — down to 24px via a scoped override.
              compactStep
                ? "gap-1.5 [&_button]:h-6 [&_button.w-7]:w-6 [&_button]:text-[length:var(--fs-caption-compact,11px)] [&_button]:leading-[var(--lh-caption-compact,14px)]"
                : "gap-2"
            )}
          >
            <div className="flex items-center gap-1.5 min-w-0">{leftContent}</div>
            <div className="flex items-center gap-1.5 shrink-0">
              {rightContent}
              <Button
                type="button"
                variant="primary"
                size="icon-sm"
                onClick={buttonMode === "stop" ? handleStop : handleSend}
                disabled={buttonMode === "stop" ? disabled : !canSend}
                aria-label={buttonLabel}
              >
                <span className="grid place-items-center *:col-start-1 *:row-start-1">
                  <AnimatePresence initial={false}>
                    <motion.span
                      key={buttonMode === "stop" ? "stop" : "arrow"}
                      initial={
                        reduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.6 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        reduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.6, transition: spring.fast.exit }
                      }
                      transition={spring.fast}
                      className="flex items-center justify-center leading-none"
                    >
                      {buttonMode === "stop" ? (
                        <span className="h-3 w-3 rounded-[3px] bg-current" />
                      ) : (
                        // Override icon-sm's small 14px svg — the send glyph reads
                        // better a touch larger. `size` matches the attribute to
                        // the CSS so the svg box stays centered.
                        <ArrowUpIcon
                          size={compactStep ? 15 : 19}
                          className={cn(
                            "block",
                            compactStep
                              ? "!h-[15px] !w-[15px]"
                              : "!h-[19px] !w-[19px]"
                          )}
                        />
                      )}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </Button>
            </div>
          </div>

          {/* Suggested prompts — a listbox under the action bar, shown while
              the draft is empty. ↓/↑ move the highlight without moving focus
              (the textarea's aria-activedescendant tracks it); Enter or click
              fills the composer. The outer motion.div collapses the region's
              height once typing hides the list; -mx-2 cancels the container
              padding so the divider runs the composer's full width. Pointer
              and keyboard share one bg-hover overlay that springs between
              row rects (fluid-hover, same as Dropdown). */}
          {suggestionsArr.length > 0 && (
            <AnimatePresence initial={false}>
              {suggestionsOpen && (
                <motion.div
                  key="suggestions"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: suggestionsRegionHeight ?? 0, opacity: 1 }}
                  // Height-only exit: the region clips shut bottom-up under
                  // overflow-hidden, so the divider holds its place until the
                  // space actually closes (a simultaneous opacity fade made it
                  // vanish mid-collapse, which read as a height glitch).
                  exit={{ height: 0 }}
                  transition={{ ...spring.moderate, bounce: 0 }}
                  // -mt-1 cancels the container's gap-1 above this region and
                  // the listbox's mt-2 restores it INSIDE the collapsible
                  // area — otherwise that 4px gap sits outside the height
                  // animation and snaps away only at unmount.
                  className="-mx-2 -mt-1 overflow-hidden"
                >
                  <div
                    ref={(el) => {
                      suggestionListRef.current = el;
                      suggestionsRegionRef(el);
                    }}
                    role="listbox"
                    id={suggestionListId}
                    aria-label="Suggested prompts"
                    onMouseEnter={suggestionHandlers.onMouseEnter}
                    onMouseMove={suggestionHandlers.onMouseMove}
                    onMouseLeave={suggestionHandlers.onMouseLeave}
                    onClick={suggestionHandlers.onClick}
                    className="relative mt-2 flex flex-col border-t border-border/60 px-1.5 pt-1.5"
                  >
                    {/* Hover / keyboard highlight: one overlay sliding
                        between rows instead of per-row backgrounds. */}
                    <FluidHoverHighlight
                      hover={suggestionHover}
                      className={shape.bg}
                    />
                    {suggestionsArr.map((s, i) => (
                      <SuggestionRow
                        key={`${s}-${i}`}
                        text={s}
                        index={i}
                        active={i === activeSuggestion}
                        keyHint={i === 0 && activeSuggestion == null}
                        optionId={`${suggestionListId}-${i}`}
                        registerItem={registerSuggestion}
                        onSelect={() => acceptSuggestion(s)}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
          {/* Politely announces auto-dispatch of queued messages. */}
          <span className="sr-only" role="status" aria-live="polite">
            {liveMsg}
          </span>
        </SurfaceProvider>
      </div>
    );

    // A size prop pins the whole composer — inner buttons, rows and queued
    // messages included — to one ladder step (matches InputGroup).
    return size ? <SizeProvider size={size}>{composer}</SizeProvider> : composer;
  }
);

InputMessage.displayName = "InputMessage";

export { InputMessage };
export type { InputMessageProps, InputMessageSlotContext, QueuedMessage };
export default InputMessage;
