"use client";

import { useState } from "react";
import { DocPage } from "@/lib/docs/DocPage";
import { IconProvider, useIcons, type IconName } from "@/lib/icon-context";
import { Button } from "@/registry/radix/button";
import { fluidIcons } from "@/registry/default/lib/icons-fluid";
import { fluidDocsIcons } from "@/lib/docs/icons/icons-fluid-docs";
import { CtaTile, ICONS_SITE, IconsSections, SectionHeading, SkillFilm, SkillRules, StrokeWeight, withPageStroke } from "@/lib/docs/icons/sections";

// The page draws Fluid whatever the site's icon setting: it's the set's page.
// Every icon follows the stroke the weights tile's sliders set.
const ICONS = Object.fromEntries(
  Object.entries({ ...fluidIcons, ...fluidDocsIcons }).map(([name, Icon]) => [name, withPageStroke(Icon)]),
);
const SLOTS = Object.keys(ICONS) as IconName[];

export default function IconsPage() {
  const [stroke, setStroke] = useState(1.5);
  const ArrowRight = useIcons()["arrow-right"];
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
              <a href={ICONS_SITE}>Discover the full library</a>
            </Button>
          </span>
        </>
      }
      slug="icons"
      showInstall={false}
    >
      <StrokeWeight stroke={stroke} onStrokeChange={setStroke}>
      <IconProvider icons={ICONS}>
        <IconsSections
          slots={SLOTS}
          headings="docs"
          specimen={false}
          cornersEnd={
            <CtaTile href={ICONS_SITE} icon="shapes" label="Browse the full library" caption="Every icon in all three corner styles" />
          }
          sizesEnd={
            <CtaTile href={ICONS_SITE} icon="sparkles" label="Learn more about the skill" caption="Your agent draws the next one in the same style" />
          }
          end={
            <>
              <SkillFilm />
              <SectionHeading title="Every new icon is held to the same rules." />
              <SkillRules />
              <CtaTile href={ICONS_SITE} icon="pencil" label="See everything included" caption="The full set and the skill that extends it" />
            </>
          }
        />
      </IconProvider>
      </StrokeWeight>
    </DocPage>
  );
}
