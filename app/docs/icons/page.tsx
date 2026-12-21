"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DocPage } from "@/lib/docs/DocPage";
import { IconProvider, useIcons, type IconName } from "@/lib/icon-context";
import { fontWeights } from "@/lib/font-weight";
import { Button } from "@/registry/radix/button";
import { fluidIcons } from "@/registry/default/lib/icons-fluid";
import { fluidDocsIcons } from "@/lib/docs/icons/icons-fluid-docs";
import { Backdrop, ICONS_SITE, IconsSections, SectionHeading, SkillFilm, SkillRules, StrokeWeight, useAccentArt, withPageStroke } from "@/lib/docs/icons/sections";

// The icon site, tagged so its analytics count the visits that come from here.
const ICONS_LINK = `${ICONS_SITE}/?utm_source=fluidfunctionalism&utm_medium=docs`;

// The page draws Fluid whatever the site's icon setting: it's the set's page.
// Icons follow the stroke the weights tile's sliders set, in that section only.
const ICONS = Object.fromEntries(
  Object.entries({ ...fluidIcons, ...fluidDocsIcons }).map(([name, Icon]) => [name, withPageStroke(Icon)]),
);
const SLOTS = Object.keys(ICONS) as IconName[];

// The count tile's background: icons adrift, kept to the edges so the line
// reads. Left and top are the icon's centre, in percent of the tile.
const DRIFT: { slot: string; x: number; y: number; size: number; turn: number }[] = [
  { slot: "search", x: 5, y: 4, size: 36, turn: -12 },
  { slot: "bell", x: 21, y: 14, size: 24, turn: 8 },
  { slot: "folder", x: 37, y: 2, size: 32, turn: 6 },
  { slot: "calendar", x: 54, y: 15, size: 26, turn: -8 },
  { slot: "mail", x: 69, y: 3, size: 36, turn: 10 },
  { slot: "heart", x: 85, y: 13, size: 28, turn: -6 },
  { slot: "star", x: 97, y: 40, size: 34, turn: 12 },
  { slot: "user", x: 89, y: 58, size: 24, turn: -10 },
  { slot: "home", x: 93, y: 84, size: 30, turn: 8 },
  { slot: "image", x: 75, y: 95, size: 36, turn: -6 },
  { slot: "lock", x: 59, y: 84, size: 24, turn: 10 },
  { slot: "globe", x: 43, y: 98, size: 32, turn: -8 },
  { slot: "tag", x: 27, y: 86, size: 26, turn: 12 },
  { slot: "settings", x: 10, y: 96, size: 34, turn: 6 },
  { slot: "rocket", x: 0, y: 50, size: 30, turn: -10 },
];

function DriftingIcons() {
  const still = useReducedMotion();
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {DRIFT.map(({ slot, x, y, size, turn }, i) => {
        const Icon = ICONS[slot];
        if (!Icon) return null;
        return (
          <motion.span
            key={slot}
            className="absolute"
            style={{ left: `${x}%`, top: `${y}%`, marginLeft: -size / 2, marginTop: -size / 2, color: "rgb(255 255 255 / 0.4)", rotate: turn }}
            // A slow bob, each icon on its own period so they never move as one.
            animate={still ? undefined : { y: [0, i % 2 ? 6 : -6, 0], rotate: [turn, turn + (i % 2 ? -4 : 4), turn] }}
            transition={{ duration: 5 + (i % 5), repeat: Infinity, ease: "easeInOut", delay: -i * 0.7 }}
          >
            <Icon size={size} />
          </motion.span>
        );
      })}
    </span>
  );
}

export default function IconsPage() {
  const [stroke, setStroke] = useState(1.5);
  const ArrowRight = useIcons()["arrow-right"];
  const art = useAccentArt();
  return (
    <DocPage
      title="Icons"
      description="Icons drawn to match the components. Their corners follow the Radius setting, so icons and interface change together."
      intro={
        <>
          The ones the components use are free. Need an icon that isn&apos;t in the set? Your coding agent draws it
          in the same style.
          {/* The way to the icon site, as the page's one
              primary button, on its own line under the intro. */}
          <span className="mt-5 block">
            <Button asChild trailingIcon={ArrowRight}>
              <a href={ICONS_LINK}>Discover the full library</a>
            </Button>
          </span>
        </>
      }
      slug="icons"
      showInstall={false}
    >
      <StrokeWeight stroke={stroke} onStrokeChange={setStroke} scope="section">
      <IconProvider icons={ICONS}>
        <IconsSections
          slots={SLOTS}
          headings="docs"
          sizesEnd={
            // The size of the full library: the accent tile, its one line in white.
            <Backdrop art={art} className="aspect-auto flex items-center justify-center px-8 py-16 text-center md:col-span-2">
              <DriftingIcons />
              <h2
                className="font-heading-display relative text-[34px] leading-[1.15]"
                style={{ color: "#fff", fontVariationSettings: fontWeights.semibold }}
              >
                1,000+ icons, and counting
              </h2>
            </Backdrop>
          }
          end={
            <>
              <SkillFilm />
              {/* The film's call to action: the page's regular button, under its steps. */}
              <div className="md:col-span-2">
                <Button asChild trailingIcon={ArrowRight}>
                  <a href={ICONS_LINK}>Learn more about the skill</a>
                </Button>
              </div>
              <SectionHeading title="What you get" />
              <SkillRules />
              <div className="md:col-span-2">
                <Button asChild trailingIcon={ArrowRight}>
                  <a href={ICONS_LINK}>See everything included</a>
                </Button>
              </div>
            </>
          }
        />
      </IconProvider>
      </StrokeWeight>
    </DocPage>
  );
}
