"use client";

import { useState } from "react";
import { DocPage } from "@/lib/docs/DocPage";
import { IconProvider, type IconName } from "@/lib/icon-context";
import { fluidIcons } from "@/registry/default/lib/icons-fluid";
import { fluidDocsIcons } from "@/lib/docs/icons/icons-fluid-docs";
import { CtaTile, ICONS_SITE, IconsSections, SkillFilm, StrokeWeight, withPageStroke } from "@/lib/docs/icons/sections";

// The page draws Fluid whatever the site's icon setting: it's the set's page.
// Every icon follows the stroke the weights tile's sliders set.
const ICONS = Object.fromEntries(
  Object.entries({ ...fluidIcons, ...fluidDocsIcons }).map(([name, Icon]) => [name, withPageStroke(Icon)]),
);
const SLOTS = Object.keys(ICONS) as IconName[];

export default function IconsPage() {
  const [stroke, setStroke] = useState(1.5);
  return (
    <DocPage
      title="Icons"
      description="The Fluid icon set, drawn on one 24 grid. Its corners follow the Radius setting: sharp, rounded or pill."
      intro={
        <>
          The full set, and a skill that draws new icons in the same style, are at{" "}
          <a href="https://icons.fluidfunctionalism.com" className="text-foreground underline underline-offset-2">
            icons.fluidfunctionalism.com
          </a>
          .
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
          cornersEnd={
            <CtaTile href={ICONS_SITE} icon="shapes" label="Get the full set" caption="Every icon in all three corner styles" />
          }
          sizesEnd={
            <CtaTile href={ICONS_SITE} icon="sparkles" label="Never run out of icons" caption="Your agent draws the next one in the same style" />
          }
          end={
            <>
              <SkillFilm />
              <CtaTile href={ICONS_SITE} icon="rocket" label="Make your icons agent-ready" caption="The full set and the skill that extends it" />
            </>
          }
        />
      </IconProvider>
      </StrokeWeight>
    </DocPage>
  );
}
