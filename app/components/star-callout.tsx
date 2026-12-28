"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GitHubIcon } from "@/app/components/github-icon";
import { Card, CardHeader, CardImage, CardTitle } from "@/registry/default/card";
import { spring } from "@/registry/default/lib/springs";
import { useShape } from "@/lib/shape-context";
import { useSurface } from "@/lib/surface-context";
import { surfaceClasses, surfaceHoverClasses } from "@/lib/surface-classes";
import { useAccent } from "@/lib/docs/accent";
import { starCalloutDoneCookie } from "@/lib/docs/site-settings";
import { CARD_BANNER, tintCardArt } from "@/lib/preset/card-options";

const REPO_URL = "https://github.com/mickadesign/fluid-functionalism";

/** The next round hundred, always ahead of the count: 1,300 at 1,200. With
 *  no count (GitHub slow or refusing), the ask stands without a number. */
function starTitle(stars: number | null): string {
  if (stars === null) return "Like it? A star makes my day";
  const goal = (Math.floor(stars / 100) + 1) * 100;
  return `Help me reach ${goal.toLocaleString("en-US")} stars`;
}

const StarCalloutContext = createContext<{ shown: boolean; finish: () => void }>({
  shown: false,
  finish: () => {},
});

/** Whether the callout still has to be answered. The root layout reads the
 *  cookie, so a visitor who answered never sees it flash on a reload. */
export function StarCalloutProvider({
  defaultDone,
  children,
}: {
  defaultDone: boolean;
  children: ReactNode;
}) {
  const [done, setDone] = useState(defaultDone);
  const finish = useCallback(() => {
    setDone(true);
    document.cookie = starCalloutDoneCookie();
  }, []);
  const value = useMemo(() => ({ shown: !done, finish }), [done, finish]);
  return <StarCalloutContext.Provider value={value}>{children}</StarCalloutContext.Provider>;
}

export function useStarCallout() {
  return useContext(StarCalloutContext);
}

/** The Sidebar page's banner footer callout, asking for a GitHub star over
 *  the author's handle. Both ways out, the ✕ and the link, put it away. */
export function StarCallout({ stars }: { stars: number | null }) {
  const title = starTitle(stars);
  const { shown, finish } = useStarCallout();
  const substrate = useSurface();
  const shape = useShape();
  const { hex } = useAccent();
  const banner = useMemo(() => tintCardArt(CARD_BANNER, hex), [hex]);
  // One step above the page at rest, one more under the pointer.
  const level = Math.min(substrate + 1, 8);

  return (
    <AnimatePresence initial={false}>
      {shown && (
        <motion.div key="star" exit={{ opacity: 0, scale: 0.96, transition: spring.fast.exit }}>
          <Card
            size="compact"
            dismissible
            onDismiss={finish}
            href={REPO_URL}
            external
            onClick={finish}
            label={`${title} on GitHub`}
            className={`${shape.container} overflow-hidden transition-[background-color,box-shadow] duration-80 ${surfaceClasses(
              level,
              2
            )} ${surfaceHoverClasses(
              level + 1,
              3
            )} shadow-[var(--shadow-2-inset)] hover:shadow-[var(--shadow-3-inset)]`}
          >
            <CardImage src={banner} className="h-28" />
            {/* The mark, centered on the art: white in light, dark in dark. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 flex h-28 items-center justify-center text-[light-dark(#fff,var(--background))]"
            >
              <GitHubIcon size={40} />
            </span>
            <CardHeader className="pt-3">
              <CardTitle className="whitespace-nowrap">{title}</CardTitle>
            </CardHeader>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
