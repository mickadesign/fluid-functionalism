"use client";

// The 3 icons /docs/guardrails draws beyond the shared set: a letter for Type,
// a stack for surfaces and brackets for Code. Docs only, so no install grows a slot that no
// component looks up. Each follows the site's icon setting (I).

import type { ComponentType } from "react";
import { Code, Layers, Type } from "lucide-react";
import { IconCode, IconStack2, IconTypography } from "@tabler/icons-react";
import { Code as PhCode, Stack as PhStack, TextT as PhTextT } from "@phosphor-icons/react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import HiCode from "@hugeicons/core-free-icons/SourceCodeIcon";
import HiLayers from "@hugeicons/core-free-icons/Layers01Icon";
import HiText from "@hugeicons/core-free-icons/TextIcon";
import { Code01, LayersThree01, Type01 } from "@untitledui/icons";
import { useIcons, type IconComponent, type IconComponentProps, type IconName } from "@/lib/icon-context";
import { fluidDocsIcons } from "@/lib/docs/icons/icons-fluid-docs";
import { useIconLibrary, type IconLibrary } from "@/lib/docs/icon-playground";
import { useShape } from "@/lib/shape-context";

export type GuardrailIcon = IconName | "type" | "layers" | "code";

/** Drawn the way icons-fluid is: ends and corners follow the Radius setting. */
function fluid(d: string): IconComponent {
  return function FluidGlyph({ size = 24, strokeWidth = 1.5, className }: IconComponentProps) {
    const sharp = useShape().variant === "sharp";
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap={sharp ? "butt" : "round"}
        strokeLinejoin={sharp ? "miter" : "round"}
        aria-hidden="true"
        className={className}
      >
        <path d={d} />
      </svg>
    );
  };
}

function tabler(Icon: ComponentType<{ size?: number; stroke?: number; className?: string }>): IconComponent {
  return function TablerGlyph({ size, strokeWidth, className }: IconComponentProps) {
    return <Icon size={size} stroke={strokeWidth} className={className} />;
  };
}

function phosphor(Icon: ComponentType<{ size?: number; weight?: "light" | "regular"; className?: string }>): IconComponent {
  return function PhosphorGlyph({ size, strokeWidth = 1.5, className }: IconComponentProps) {
    return <Icon size={size} weight={strokeWidth >= 1.75 ? "regular" : "light"} className={className} />;
  };
}

function hugeicons(icon: unknown): IconComponent {
  return function HugeiconsGlyph(props: IconComponentProps) {
    return <HugeiconsIcon icon={icon as IconSvgElement} {...props} />;
  };
}

function untitledui(Icon: ComponentType<{ width?: number; height?: number; strokeWidth?: number; className?: string }>): IconComponent {
  return function UntitledUiGlyph({ size, strokeWidth, className }: IconComponentProps) {
    return <Icon width={size} height={size} strokeWidth={strokeWidth} className={className} />;
  };
}

const EXTRA: Record<Exclude<GuardrailIcon, IconName>, Record<IconLibrary, IconComponent>> = {
  type: {
    fluid: fluid("M4 7.5V4h16v3.5M12 4v16M8.5 20h7"),
    lucide: Type,
    tabler: tabler(IconTypography),
    phosphor: phosphor(PhTextT),
    hugeicons: hugeicons(HiText),
    untitledui: untitledui(Type01),
  },
  layers: {
    fluid: fluid("M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"),
    lucide: Layers,
    tabler: tabler(IconStack2),
    phosphor: phosphor(PhStack),
    hugeicons: hugeicons(HiLayers),
    untitledui: untitledui(LayersThree01),
  },
  code: {
    fluid: fluidDocsIcons.code,
    lucide: Code,
    tabler: tabler(IconCode),
    phosphor: phosphor(PhCode),
    hugeicons: hugeicons(HiCode),
    untitledui: untitledui(Code01),
  },
};

/** Every icon a group can name, in the library the visitor picked. */
export function useGuardrailIcons(): Record<GuardrailIcon, IconComponent> {
  const icons = useIcons();
  const { iconLibrary } = useIconLibrary();
  return { ...icons, type: EXTRA.type[iconLibrary], layers: EXTRA.layers[iconLibrary], code: EXTRA.code[iconLibrary] };
}
