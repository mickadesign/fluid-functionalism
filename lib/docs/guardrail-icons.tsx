"use client";

// The icons /docs/guardrails draws beyond the shared set: a letter for Type, a
// stack for surfaces, Figma's 4 squares for Components, a gap between 2 walls
// for Spacing, a compass for Navigation and a gauge for speed. Docs only, so no
// install grows a slot that no component looks up. Each follows the site's icon setting (I).

import type { ComponentType } from "react";
import { BetweenVerticalStart, Compass, Component, Gauge, Layers, Type } from "lucide-react";
import { IconCompass, IconComponents, IconGauge, IconSpacingHorizontal, IconStack2, IconTypography } from "@tabler/icons-react";
import { ArrowsOutLineHorizontal as PhSpacing, Compass as PhCompass, DiamondsFour as PhComponents, Gauge as PhGauge, Stack as PhStack, TextT as PhTextT } from "@phosphor-icons/react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import HiCompass from "@hugeicons/core-free-icons/Compass01Icon";
import HiSpeed from "@hugeicons/core-free-icons/DashboardSpeed01Icon";
import HiSpacing from "@hugeicons/core-free-icons/DistributeHorizontalCenterIcon";
import HiComponents from "@hugeicons/core-free-icons/ComponentIcon";
import HiLayers from "@hugeicons/core-free-icons/Layers01Icon";
import HiText from "@hugeicons/core-free-icons/TextIcon";
import { Compass03, LayersThree01, LayoutGrid01, SpacingWidth01, Speedometer02, Type01 } from "@untitledui/icons";
import { useIcons, type IconComponent, type IconComponentProps, type IconName } from "@/lib/icon-context";
import { useIconLibrary, type IconLibrary } from "@/lib/docs/icon-playground";
import { useShape } from "@/lib/shape-context";

export type GuardrailIcon = IconName | "type" | "layers" | "components" | "spacing" | "navigation" | "speed";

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
  components: {
    fluid: fluid("M12 2.5l3.5 3.5-3.5 3.5L8.5 6zM12 14.5l3.5 3.5-3.5 3.5L8.5 18zM6 8.5L9.5 12 6 15.5 2.5 12zM18 8.5l3.5 3.5-3.5 3.5-3.5-3.5z"),
    lucide: Component,
    tabler: tabler(IconComponents),
    phosphor: phosphor(PhComponents),
    hugeicons: hugeicons(HiComponents),
    untitledui: untitledui(LayoutGrid01),
  },
  spacing: {
    fluid: fluid("M3.5 4v16M20.5 4v16M7.5 12h9M10 9l-3 3 3 3M14 9l3 3-3 3"),
    lucide: BetweenVerticalStart,
    tabler: tabler(IconSpacingHorizontal),
    phosphor: phosphor(PhSpacing),
    hugeicons: hugeicons(HiSpacing),
    untitledui: untitledui(SpacingWidth01),
  },
  navigation: {
    fluid: fluid("M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM16 8l-2.5 5.5L8 16l2.5-5.5z"),
    lucide: Compass,
    tabler: tabler(IconCompass),
    phosphor: phosphor(PhCompass),
    hugeicons: hugeicons(HiCompass),
    untitledui: untitledui(Compass03),
  },
  speed: {
    fluid: fluid("M5.6 19a9 9 0 1 1 12.8 0M12 14l4-4.5"),
    lucide: Gauge,
    tabler: tabler(IconGauge),
    phosphor: phosphor(PhGauge),
    hugeicons: hugeicons(HiSpeed),
    untitledui: untitledui(Speedometer02),
  },
};

/** Every icon a group can name, in the library the visitor picked. */
export function useGuardrailIcons(): Record<GuardrailIcon, IconComponent> {
  const icons = useIcons();
  const { iconLibrary } = useIconLibrary();
  const extra = Object.fromEntries(
    Object.entries(EXTRA).map(([name, byLibrary]) => [name, byLibrary[iconLibrary]]),
  ) as Record<keyof typeof EXTRA, IconComponent>;
  return { ...icons, ...extra };
}
