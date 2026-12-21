"use client";

// ---------------------------------------------------------------------------
// The 25 Fluid icons the Icons page's sections draw beyond the
// ones in icons-fluid (lib/docs/icons). Docs only: never a registry item.
// Drawn like icons-fluid, so corners follow the Radius setting.
//
// Generated from the icon set's source. Edit there, not here.
// ---------------------------------------------------------------------------

import { useId } from "react";

import type { IconComponent } from "@/lib/icon-context";
import { useShape } from "@/lib/shape-context";

type Layer = { m: string; o?: 1 };
type Glyph = { s?: Layer[]; b: Layer[]; r?: Layer[] };

// Keyed by string, not ShapeVariant: older copies of shape-context have no
// "sharp", and an unknown style falls back to Rounded's drawing.
const CORNERS: Record<string, "s" | "b" | "r"> = { sharp: "s", rounded: "b", pill: "r" };
const CAPS = {
  s: { strokeLinecap: "butt", strokeLinejoin: "miter" },
  b: { strokeLinecap: "round", strokeLinejoin: "round" },
  r: { strokeLinecap: "round", strokeLinejoin: "round" },
} as const;
/** Clear space an upper layer knocks out of the ones under it, in strokes. */
const CUT = 5;

const GLYPHS: Record<string, Glyph> = {
  "at-sign": {"b":[{"m":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-10 10h7\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M16 7.25L16 13A3 3 0 0 0 22 13L22 12A10 10 0 1 0 12 22L19.75 22\"/></g>"}],"r":[{"m":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M16 8L16 13A3 3 0 0 0 22 13L22 12A10 10 0 1 0 12 22L19 22\"/>"}]},
  "bold": {"b":[{"m":"<path d=\"M7 4h6.5a4 4 0 0 1 0 8H7z\"/><path d=\"M7 12h7.5a4 4 0 0 1 0 8H7z\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M7 4L13.5 4A4 4 0 0 1 13.5 12L7 12Z\"/><path d=\"M7 12L14.5 12A4 4 0 0 1 14.5 20L7 20Z\"/></g>"}],"r":[{"m":"<path d=\"M7 4L13.5 4A4 4 0 0 1 13.5 12L7 12Z\"/><path d=\"M7 12L14.5 12A4 4 0 0 1 14.5 20L7 20Z\"/>"}]},
  "code": {"b":[{"m":"<path d=\"M8 6l-6 6 6 6M16 6l6 6-6 6\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M8.53 5.47L2 12L8.53 18.53M15.47 5.47L22 12L15.47 18.53\"/></g>"}],"r":[{"m":"<path d=\"M8 6L2 12L8 18M16 6L22 12L16 18\"/>"}]},
  "credit-card": {"b":[{"m":"<rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"3\"/><path d=\"M2 10h20M6.5 14.5h4\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"0\"/><path d=\"M2 10L22 10M5.75 14.5L11.25 14.5\"/></g>"}],"r":[{"m":"<rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"4.5\"/><path d=\"M2 10L22 10M6.5 14.5L10.5 14.5\"/>"}]},
  "eye": {"b":[{"m":"<path d=\"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M2 12C2 12 5.5 5 12 5C18.5 5 22 12 22 12C22 12 18.5 19 12 19C5.5 19 2 12 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/></g>"}],"r":[{"m":"<path d=\"M2 12C2 12 5.5 5 12 5C18.5 5 22 12 22 12C22 12 18.5 19 12 19C5.5 19 2 12 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/>"}]},
  "git-branch": {"b":[{"m":"<path d=\"M15 6a9 9 0 0 0-9 9V3\"/><circle cx=\"18\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M15 6A9 9 0 0 0 6 15L6 2.25\"/><circle cx=\"18\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/></g>"}],"r":[{"m":"<path d=\"M15 6A9 9 0 0 0 6 15L6 3\"/><circle cx=\"18\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/>"}]},
  "git-pull-request": {"b":[{"m":"<circle cx=\"18\" cy=\"18\" r=\"3\"/><circle cx=\"6\" cy=\"6\" r=\"3\"/><path d=\"M13 6h3a2 2 0 0 1 2 2v7M6 9v12\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><circle cx=\"18\" cy=\"18\" r=\"3\"/><circle cx=\"6\" cy=\"6\" r=\"3\"/><path d=\"M12.25 6L18 6L18 15M6 9L6 21.75\"/></g>"}],"r":[{"m":"<circle cx=\"18\" cy=\"18\" r=\"3\"/><circle cx=\"6\" cy=\"6\" r=\"3\"/><path d=\"M13 6L15 6A3 3 0 0 1 18 9L18 15M6 9L6 21\"/>"}]},
  "italic": {"b":[{"m":"<path d=\"M10 4h8M6 20h8M15 4L9 20\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M9.25 4L18.75 4M5.25 20L14.75 20M15 4L9 20\"/></g>"}],"r":[{"m":"<path d=\"M10 4L18 4M6 20L14 20M15 4L9 20\"/>"}]},
  "keyboard": {"b":[{"m":"<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"2\"/><path d=\"M6 10h.01\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M10 10h.01\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M14 10h.01\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M18 10h.01\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M6 14h.01\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M18 14h.01\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M10 14h4\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"0\"/><path d=\"M6 10L6.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:square\"/><path d=\"M10 10L10.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:square\"/><path d=\"M14 10L14.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:square\"/><path d=\"M18 10L18.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:square\"/><path d=\"M6 14L6.01 14\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:square\"/><path d=\"M18 14L18.01 14\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:square\"/><path d=\"M9.25 14L14.75 14\"/></g>"}],"r":[{"m":"<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"3\"/><path d=\"M6 10L6.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M10 10L10.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M14 10L14.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M18 10L18.01 10\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M6 14L6.01 14\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M18 14L18.01 14\" style=\"stroke-width:calc(var(--sw) * 1.75);stroke-linecap:round\"/><path d=\"M10 14L14 14\"/>"}]},
  "list": {"b":[{"m":"<circle cx=\"4\" cy=\"6\" r=\"1\"/><circle cx=\"4\" cy=\"12\" r=\"1\"/><circle cx=\"4\" cy=\"18\" r=\"1\"/><path d=\"M9 6h12M9 12h12M9 18h12\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><rect x=\"3\" y=\"5\" width=\"2\" height=\"2\"/><rect x=\"3\" y=\"11\" width=\"2\" height=\"2\"/><rect x=\"3\" y=\"17\" width=\"2\" height=\"2\"/><path d=\"M8.25 6L21.75 6M8.25 12L21.75 12M8.25 18L21.75 18\"/></g>"}],"r":[{"m":"<circle cx=\"4\" cy=\"6\" r=\"1\"/><circle cx=\"4\" cy=\"12\" r=\"1\"/><circle cx=\"4\" cy=\"18\" r=\"1\"/><path d=\"M9 6L21 6M9 12L21 12M9 18L21 18\"/>"}]},
  "list-checks": {"b":[{"m":"<path d=\"M13 5h8M13 12h8M13 19h8\"/><path d=\"M3 17l2 2 4-4M3 7l2 2 4-4\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M12.25 5L21.75 5M12.25 12L21.75 12M12.25 19L21.75 19\"/><path d=\"M2.47 16.47L5 19L9.53 14.47M2.47 6.47L5 9L9.53 4.47\"/></g>"}],"r":[{"m":"<path d=\"M13 5L21 5M13 12L21 12M13 19L21 19\"/><path d=\"M3 17L5 19L9 15M3 7L5 9L9 5\"/>"}]},
  "list-ordered": {"b":[{"m":"<path d=\"M11 6h9M11 12h9M12 18h8\"/><path d=\"M4 16a2 2 0 1 1 4 0c0 .59-.5 1-1 1.5L4 20h4\"/><path d=\"M6 10V4L4 6\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M10.25 6L20.75 6M10.25 12L20.75 12M11.25 18L20.75 18\"/><path d=\"M4.139 16.733A2 2 0 1 1 8 16C8 16.59 7.5 17 7 17.5L4 20L8.75 20\"/><path d=\"M6 10.75L6 4L3.47 6.53\"/></g>"}],"r":[{"m":"<path d=\"M11 6L20 6M11 12L20 12M12 18L20 18\"/><path d=\"M4 16A2 2 0 1 1 8 16C8 16.59 7.5 17 7 17.5L4 20L8 20\"/><path d=\"M6 10L6 4L4 6\"/>"}]},
  "mouse-pointer-2": {"b":[{"m":"<path d=\"M4.398 3.544L19.602 9.456A0.573 0.573 0 0 1 19.596 10.527L13.638 12.761A1.5 1.5 0 0 0 12.761 13.638L10.527 19.596A0.573 0.573 0 0 1 9.456 19.602L3.544 4.398A0.66 0.66 0 0 1 4.398 3.544Z\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M3.001 3.001L21.001 10L13 13L10 21.001L3.001 3.001Z\"/></g>"}],"r":[{"m":"<path d=\"M5.097 3.816L18.902 9.184A0.859 0.859 0 0 1 18.893 10.79L13.957 12.641A2.25 2.25 0 0 0 12.641 13.957L10.79 18.893A0.859 0.859 0 0 1 9.184 18.902L3.816 5.097A0.99 0.99 0 0 1 5.097 3.816Z\"/>"}]},
  "mic": {"b":[{"m":"<path d=\"M19 10v2a7 7 0 0 1-7 7m-7-9v2a7 7 0 0 0 7 7m0 0v3m-4 0h8m-4-7a3 3 0 0 1-3-3V5a3 3 0 1 1 6 0v7a3 3 0 0 1-3 3z\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M19 9.25L19 12A7 7 0 0 1 12 19M5 9.25L5 12A7 7 0 0 0 12 19M12 19L12 22M7.25 22L16.75 22M9 12L9 5A3 3 0 1 1 15 5L15 12A3 3 0 0 1 12 15A3 3 0 0 1 9 12Z\"/></g>"}],"r":[{"m":"<path d=\"M19 10L19 12A7 7 0 0 1 12 19M5 10L5 12A7 7 0 0 0 12 19M12 19L12 22M8 22L16 22M9 12L9 5A3 3 0 1 1 15 5L15 12A3 3 0 0 1 12 15A3 3 0 0 1 9 12Z\"/>"}]},
  "paperclip": {"b":[{"m":"<path d=\"M21.15 10.9l-9.01 9.02a5.25 5.25 0 0 1-7.43-7.43l9.02-9.01a3.5 3.5 0 1 1 4.95 4.95l-8.66 8.66a1.75 1.75 0 1 1-2.48-2.48l7.6-7.6\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M21.68 10.369L12.14 19.92A5.25 5.25 0 0 1 4.71 12.49L13.73 3.48A3.5 3.5 0 1 1 18.68 8.43L10.02 17.09A1.75 1.75 0 1 1 7.54 14.61L15.67 6.48\"/></g>"}],"r":[{"m":"<path d=\"M21.15 10.9L12.14 19.92A5.25 5.25 0 0 1 4.71 12.49L13.73 3.48A3.5 3.5 0 1 1 18.68 8.43L10.02 17.09A1.75 1.75 0 1 1 7.54 14.61L15.14 7.01\"/>"}]},
  "quote": {"b":[{"m":"<path d=\"M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.67-1.33 4.33-4 5\"/><path d=\"M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.67-1.33 4.33-4 5\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M10.75 11L5 11L5 6L10 6L10 13C10 15.912 8.417 17.623 5.239 18.158\"/><path d=\"M19.75 11L14 11L14 6L19 6L19 13C19 15.912 17.417 17.623 14.239 18.158\"/></g>"}],"r":[{"m":"<path d=\"M10 11L6.5 11A1.5 1.5 0 0 1 5 9.5L5 7.5A1.5 1.5 0 0 1 6.5 6L8.5 6A1.5 1.5 0 0 1 10 7.5L10 13C10 15.67 8.67 17.33 6 18\"/><path d=\"M19 11L15.5 11A1.5 1.5 0 0 1 14 9.5L14 7.5A1.5 1.5 0 0 1 15.5 6L17.5 6A1.5 1.5 0 0 1 19 7.5L19 13C19 15.67 17.67 17.33 15 18\"/>"}]},
  "refresh": {"b":[{"m":"<path d=\"M3.54 8.92A9 9 0 0 1 18.36 5.64L21 8.28M21 3.28v5h-5\"/><path d=\"M20.46 15.08A9 9 0 0 1 5.64 18.36L3 15.72M3 20.72v-5h5\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M3.313 9.634A9 9 0 0 1 18.36 5.64L21 8.28M21 2.53L21 8.28L15.25 8.28\"/><path d=\"M20.687 14.366A9 9 0 0 1 5.64 18.36L3 15.72M3 21.47L3 15.72L8.75 15.72\"/></g>"}],"r":[{"m":"<path d=\"M3.54 8.92A9 9 0 0 1 18.36 5.64L21 8.28M21 3.28L21 8.28L16 8.28\"/><path d=\"M20.46 15.08A9 9 0 0 1 5.64 18.36L3 15.72M3 20.72L3 15.72L8 15.72\"/>"}]},
  "shapes": {"b":[{"m":"<path d=\"M12 2.5l4 7H8z\"/><rect x=\"3\" y=\"14.5\" width=\"6.5\" height=\"6.5\" rx=\"2\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"3.5\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M12 2.5L16 9.5L8 9.5Z\"/><rect x=\"3\" y=\"14.5\" width=\"6.5\" height=\"6.5\" rx=\"0\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"3.5\"/></g>"}],"r":[{"m":"<path d=\"M12 2.5L16 9.5L8 9.5Z\"/><rect x=\"3\" y=\"14.5\" width=\"6.5\" height=\"6.5\" rx=\"3\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"3.5\"/>"}]},
  "share": {"b":[{"m":"<path d=\"M21 12v4.2c0 1.68 0 2.52-.33 3.16a3 3 0 0 1-1.31 1.31C18.72 21 17.88 21 16.2 21H7.8c-1.68 0-2.52 0-3.16-.33a3 3 0 0 1-1.31-1.31C3 18.72 3 17.88 3 16.2V12\"/><path d=\"M16 7l-4-4-4 4M12 3v12\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M21 11.25L21 21L3 21L3 11.25\"/><path d=\"M16.53 7.53L12 3L7.47 7.53M12 3L12 15.75\"/></g>"}],"r":[{"m":"<path d=\"M21 12L21 14.1C21 16.515 21 17.723 20.526 18.642A4.312 4.312 0 0 1 18.643 20.526C17.723 21 16.515 21 14.1 21L9.9 21C7.485 21 6.277 21 5.357 20.526A4.312 4.312 0 0 1 3.474 18.643C3 17.723 3 16.515 3 14.1L3 12\"/><path d=\"M16 7L12 3L8 7M12 3L12 15\"/>"}]},
  "sparkles": {"b":[{"m":"<path d=\"M15 2L15.54 4.39C16 6.42 17.58 8 19.61 8.46L22 9L19.61 9.54C17.58 10 16 11.58 15.54 13.61L15 16L14.46 13.61C14 11.58 12.42 10 10.39 9.54L8 9L10.39 8.46C12.42 8 14 6.42 14.46 4.39L15 2z\"/><path d=\"M6 14L6.31 15.36C6.57 16.52 7.48 17.43 8.64 17.69L10 18L8.64 18.31C7.48 18.57 6.57 19.48 6.31 20.64L6 22L5.69 20.64C5.43 19.48 4.52 18.57 3.36 18.31L2 18L3.36 17.69C4.52 17.43 5.43 16.52 5.69 15.36L6 14z\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M15 2L16.29 7.71L22 9L16.29 10.29L15 16L13.71 10.29L8 9L13.71 7.71Z\"/><path d=\"M6 14L6.743 17.257L10 18L6.743 18.743L6 22L5.257 18.743L2 18L5.257 17.257Z\"/></g>"}],"r":[{"m":"<path d=\"M15 2L15.27 3.195C15.896 5.956 18.044 8.104 20.805 8.73L22 9L20.805 9.27C18.044 9.896 15.896 12.044 15.27 14.805L15 16L14.73 14.805C14.104 12.044 11.956 9.896 9.195 9.27L8 9L9.195 8.73C11.956 8.104 14.104 5.956 14.73 3.195Z\"/><path d=\"M6 14L6.155 14.68C6.508 16.256 7.744 17.492 9.32 17.845L10 18L9.32 18.155C7.744 18.508 6.508 19.744 6.155 21.32L6 22L5.845 21.32C5.492 19.744 4.256 18.508 2.68 18.155L2 18L2.68 17.845C4.256 17.492 5.492 16.256 5.845 14.68Z\"/>"}]},
  "strikethrough": {"b":[{"m":"<path d=\"M5 12h14\"/><path d=\"M16 7c-.6-1.3-2.1-2-4-2-2.5 0-4.5 1.3-4.5 3.5S9.5 12 12 12s4.5 1.3 4.5 3.5S14.5 19 12 19c-1.9 0-3.4-.7-4-2\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M4.25 12L19.75 12\"/><path d=\"M16.229 7.735C15.912 5.966 14.232 5 12 5C9.5 5 7.5 6.3 7.5 8.5C7.5 10.7 9.5 12 12 12C14.5 12 16.5 13.3 16.5 15.5C16.5 17.7 14.5 19 12 19C9.768 19 8.088 18.034 7.771 16.265\"/></g>"}],"r":[{"m":"<path d=\"M5 12L19 12\"/><path d=\"M16 7C15.4 5.7 13.9 5 12 5C9.5 5 7.5 6.3 7.5 8.5C7.5 10.7 9.5 12 12 12C14.5 12 16.5 13.3 16.5 15.5C16.5 17.7 14.5 19 12 19C10.1 19 8.6 18.3 8 17\"/>"}]},
  "thumbs-down": {"b":[{"m":"<g transform=\"matrix(1 0 0 -1 0 24)\"><path d=\"M7 10v11\"/><path d=\"M7 10l4-8a2.5 2.5 0 0 1 3 3l-1 4h6a2 2 0 0 1 2 2.3l-1.4 7A2 2 0 0 1 17.6 21H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z\"/></g>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><g transform=\"matrix(1 0 0 -1 0 24)\"><path d=\"M7 10L7 21\"/><path d=\"M7 10L11 2A2.5 2.5 0 0 1 14 5L13 9L21.46 9L19.06 21L3 21L3 10Z\"/></g></g>"}],"r":[{"m":"<g transform=\"matrix(1 0 0 -1 0 24)\"><path d=\"M7 10L7 21\"/><path d=\"M7 10L11 2A2.5 2.5 0 0 1 14 5L13 9L17.77 9A3 3 0 0 1 20.77 12.45L19.87 16.95A3 3 0 0 1 16.87 21L4.5 21A1.5 1.5 0 0 1 3 19.5L3 11.5A1.5 1.5 0 0 1 4.5 10Z\"/></g>"}]},
  "thumbs-up": {"b":[{"m":"<path d=\"M7 10v11\"/><path d=\"M7 10l4-8a2.5 2.5 0 0 1 3 3l-1 4h6a2 2 0 0 1 2 2.3l-1.4 7A2 2 0 0 1 17.6 21H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M7 10L7 21\"/><path d=\"M7 10L11 2A2.5 2.5 0 0 1 14 5L13 9L21.46 9L19.06 21L3 21L3 10Z\"/></g>"}],"r":[{"m":"<path d=\"M7 10L7 21\"/><path d=\"M7 10L11 2A2.5 2.5 0 0 1 14 5L13 9L17.77 9A3 3 0 0 1 20.77 12.45L19.87 16.95A3 3 0 0 1 16.87 21L4.5 21A1.5 1.5 0 0 1 3 19.5L3 11.5A1.5 1.5 0 0 1 4.5 10Z\"/>"}]},
  "trash": {"b":[{"m":"<path d=\"M3 6.5h18M8.5 6.5v-2A1.5 1.5 0 0 1 10 3h4a1.5 1.5 0 0 1 1.5 1.5v2\"/><path d=\"M5 6.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.5\"/><path d=\"M9.5 11v5.5M14.5 11v5.5\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M2.79 6.83L21.21 6.83M8.71 6.83L8.71 3.54L15.29 3.54L15.29 6.83\"/><path d=\"M5.42 6.83L5.42 20.46L18.58 20.46L18.58 6.83\"/><path d=\"M9.65 10.31L9.65 16.98M14.35 10.31L14.35 16.98\"/></g>"}],"r":[{"m":"<path d=\"M3 6.5L21 6.5M8.5 6.5L8.5 5.25A2.25 2.25 0 0 1 10.75 3L13.25 3A2.25 2.25 0 0 1 15.5 5.25L15.5 6.5\"/><path d=\"M5 6.5L5 18A3 3 0 0 0 8 21L16 21A3 3 0 0 0 19 18L19 6.5\"/><path d=\"M9.5 11L9.5 16.5M14.5 11L14.5 16.5\"/>"}]},
  "underline": {"b":[{"m":"<path d=\"M7 4v6.5a5 5 0 0 0 10 0V4M5 20h14\"/>"}],"s":[{"m":"<g stroke-miterlimit=\"1.5\"><path d=\"M7 3.25L7 10.5A5 5 0 0 0 17 10.5L17 3.25M4.25 20L19.75 20\"/></g>"}],"r":[{"m":"<path d=\"M7 4L7 10.5A5 5 0 0 0 17 10.5L17 4M5 20L19 20\"/>"}]},
};

function makeIcon(glyph: Glyph): IconComponent {
  return function FluidIcon({ size = 24, strokeWidth = 1.5, className }) {
    const id = `ff${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
    const corner = CORNERS[useShape().variant] ?? "b";
    const layers = glyph[corner] ?? glyph.b;
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        {...CAPS[corner]}
        aria-hidden="true"
        className={className}
        style={{ ["--sw" as string]: `${strokeWidth}px` }}
      >
        {layers.map(({ m }, i) => {
          const above = layers.slice(i + 1);
          if (!above.length) return <g key={i} dangerouslySetInnerHTML={{ __html: m }} />;
          return (
            <g key={i}>
              <mask id={`${id}-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                <rect width="24" height="24" fill="white" stroke="none" />
                {above.map((l, k) => (
                  <g
                    key={k}
                    stroke="black"
                    fill={l.o ? "black" : "none"}
                    style={{ strokeWidth: l.o ? "var(--sw)" : `calc(var(--sw) * ${CUT})` }}
                    dangerouslySetInnerHTML={{ __html: l.m }}
                  />
                ))}
              </mask>
              <g mask={`url(#${id}-${i})`} dangerouslySetInnerHTML={{ __html: m }} />
            </g>
          );
        })}
      </svg>
    );
  };
}

export const fluidDocsIcons = Object.fromEntries(
  Object.entries(GLYPHS).map(([name, glyph]) => [name, makeIcon(glyph)]),
) as Record<string, IconComponent>;
