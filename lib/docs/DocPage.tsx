"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import { fontWeights } from "@/registry/default/lib/font-weight";
import { useSizeVariant } from "@/lib/size-context";
import { CopyPromptButton } from "@/lib/docs/copy-prompt-button";
import { buildInstallPrompt } from "@/lib/docs/install-prompt";
import { Button } from "@/registry/radix/button";
import { useIcon } from "@/lib/icon-context";
import { docOrder, systemList } from "@/lib/docs/components";
import { Tooltip, TooltipGroup } from "@/registry/radix/tooltip";
import { useBase, DUAL_FLAVOR_SLUGS } from "@/lib/base-context";
import { useHoverMode } from "@/lib/docs/hover-mode";

interface DocPageProps {
  title: string;
  description: ReactNode;
  /** A short paragraph under the description, read before the install. */
  intro?: ReactNode;
  /** A section title over the intro, for one long enough to need it. It then
   *  sits under the install instead of over it. */
  introTitle?: string;
  /** The intro title's id, for a table of contents to link to. */
  introId?: string;
  /** Slug used for prev/next navigation (must match a `componentList` entry). */
  slug?: string;
  /** Registry slug used for the auto-injected Installation snippet. Defaults to
   *  the page's `systemList` entry, then to `slug`. System pages set it there
   *  (e.g. `surfaces` installs `elevated`), so their Markdown agrees. */
  installSlug?: string;
  /** Set to false to skip the auto-injected Installation block (when the page provides its own). */
  showInstall?: boolean;
  /** Replaces the flavor note under the install command with a short
   *  description of what the command actually adds — for system pages,
   *  where "which primitive flavor" is the wrong question. Defaults to the
   *  page's `systemList` entry. */
  installNote?: string;
  /** Replaces the generated install brief, for a page whose install is not a
   *  registry item (the skill page installs an agent skill). */
  installPrompt?: string;
  /** Runs after the install prompt is copied, e.g. for analytics. */
  onInstallCopy?: () => void;
  children: ReactNode;
}

export function DocPage({
  title,
  description,
  intro,
  introTitle,
  introId,
  slug,
  installSlug: installSlugProp,
  showInstall = true,
  installNote: installNoteProp,
  installPrompt,
  onInstallCopy,
  children,
}: DocPageProps) {
  const system = systemList.find((s) => s.slug === slug);
  const installSlug = installSlugProp ?? system?.installSlug;
  const installNote = installNoteProp ?? system?.installNote;
  const ArrowRight = useIcon("arrow-right");
  const { base } = useBase();
  const hover = useHoverMode();
  // Square buttons have no provider-following value, so the prev/next arrows
  // derive their step explicitly (see /docs/sizes).
  const iconSize =
    useSizeVariant() === "compact" ? ("icon-compact" as const) : ("icon" as const);

  const currentIndex = slug ? docOrder.findIndex((c) => c.slug === slug) : -1;
  // The first doc page steps back to the Changelog, which sits between the
  // Introduction and the systems in the sidebar.
  const prev = currentIndex > 0
    ? { href: `/docs/${docOrder[currentIndex - 1].slug}`, name: docOrder[currentIndex - 1].name }
    : currentIndex === 0
      ? { href: "/changelog", name: "Changelog" }
      : null;
  const next = currentIndex >= 0 && currentIndex < docOrder.length - 1 ? docOrder[currentIndex + 1] : null;

  return (
    <div className="flex flex-col gap-8 px-6">
      <div>
        {/* The title and the arrows share a row, centered on each other; the
            description runs full width below them. */}
        <div className="flex items-center justify-between gap-4">
          {/* Page chrome rides the type-scale roles (see /docs/sizes):
              display for the h1, body for the description. */}
          <h1
            className="text-site-display text-foreground leading-none"
            style={{ fontVariationSettings: fontWeights.bold }}
          >
            {title}
          </h1>
          {slug && (
            // -my-2: the 36px buttons (28px compact) overhang the title's
            // line box instead of stretching the row, so the description
            // stays 8px under the title at every size.
            <div className="flex items-center gap-1 shrink-0 -my-2">
              {/* Prev and next share one gliding tooltip. */}
              <TooltipGroup>
                {prev ? (
                  <Tooltip content={prev.name} shortcut="←">
                    <Button asChild variant="ghost" size={iconSize}>
                      <Link href={prev.href} aria-label={`Previous: ${prev.name}`}>
                        <ArrowRight className="rotate-180" />
                      </Link>
                    </Button>
                  </Tooltip>
                ) : (
                  <Button variant="ghost" size={iconSize} disabled aria-label="No previous component">
                    <ArrowRight className="rotate-180" />
                  </Button>
                )}
                {next ? (
                  <Tooltip content={next.name} shortcut="→">
                    <Button asChild variant="ghost" size={iconSize}>
                      <Link href={`/docs/${next.slug}`} aria-label={`Next: ${next.name}`}>
                        <ArrowRight />
                      </Link>
                    </Button>
                  </Tooltip>
                ) : (
                  <Button variant="ghost" size={iconSize} disabled aria-label="No next component">
                    <ArrowRight />
                  </Button>
                )}
              </TooltipGroup>
            </div>
          )}
        </div>
        <p className="mt-2 text-site-body text-muted-foreground">{description}</p>
        {intro && !introTitle && <p className="mt-4 text-site-body text-muted-foreground">{intro}</p>}
      </div>
      {slug && showInstall && (
        // Two columns: title with its note on the left, the copy button
        // vertically centered on the right. The note wraps plainly (no
        // balance) so its lines run up to the button instead of leaving a
        // wide gap beside it on narrow screens.
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h2
              className="text-site-title text-foreground leading-none"
              style={{ fontVariationSettings: fontWeights.semibold }}
            >
              Installation
            </h2>
            {installNote ? (
              <p className="text-site-body text-muted-foreground">{installNote}</p>
            ) : DUAL_FLAVOR_SLUGS.has(installSlug ?? slug) ? (
              <p className="text-site-body text-muted-foreground">
                {base === "base"
                  ? "Base UI flavor. Switch in the right panel."
                  : "Radix flavor. Switch in the right panel."}
              </p>
            ) : (
              <p className="text-site-body text-muted-foreground">
                One prompt for your coding agent: install command, usage, props.
              </p>
            )}
          </div>
          <CopyPromptButton
            prompt={installPrompt ?? buildInstallPrompt({ slug, installSlug, base, hover })}
            onCopy={onInstallCopy}
          />
        </div>
      )}
      {intro && introTitle && (
        <div className="flex flex-col gap-2">
          <DocSectionTitle id={introId}>{introTitle}</DocSectionTitle>
          <p className="text-site-body text-muted-foreground">{intro}</p>
        </div>
      )}
      {children}
    </div>
  );
}

interface DocSectionProps {
  /** Omit it when what's inside carries the heading itself (a table with
   *  the title on its toolbar's row: see DocSectionTitle). */
  title?: string;
  /** More air above, for a long page whose sections hold many items. */
  spacious?: boolean;
  children: ReactNode;
}

/** A section's heading, for content that places it itself. With an `id`, a
 *  table of contents can link to it. */
export function DocSectionTitle({ id, children, className }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <h2
      id={id}
      className={"text-site-title text-foreground leading-none" + (id ? " scroll-mt-6" : "") + (className ? ` ${className}` : "")}
      style={{ fontVariationSettings: fontWeights.semibold }}
    >
      {children}
    </h2>
  );
}

export function DocSection({ title, spacious, children }: DocSectionProps) {
  // Section headings are the title role of the type scale (see /docs/sizes).
  // The extra top padding (over the page's gap-8) lets each section breathe
  // and makes the title read as a fresh start rather than a caption for
  // whatever sat above it. The heading's negative margin tucks the
  // description against its title (8px) while the gap gives the content
  // below the description a fuller 16px.
  return (
    <div className={`flex flex-col gap-4 ${spacious ? "pt-16" : "pt-6"}`}>
      {title !== undefined && <DocSectionTitle className="-mb-2">{title}</DocSectionTitle>}
      {children}
    </div>
  );
}
