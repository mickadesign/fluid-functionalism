"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { fontWeights } from "@/lib/font-weight";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  useSidebar,
} from "@/components/flavored/sidebar";
import { componentList, systemNavList, systemSoonList } from "@/lib/docs/components";
import { KIND_DOT } from "@/lib/changelog/kind-style";
import { useReleaseMarks } from "@/lib/changelog/marks";
import { GitHubStarButton, SettingsContent } from "@/app/components/right-panel";
import { SiteCommandMenuTrigger } from "@/app/components/site-command-menu";

interface NavEntry {
  slug: string;
  name: string;
  /** Announced, not built yet: a disabled row with a Soon badge. */
  soon?: boolean;
}

/** The New dot, in the accent (the changelog's New color): on every page
 *  out in the last 30 days (recentNew in lib/changelog/load.ts). */
function NewDot() {
  // Rendered as a flex sibling of the weight-animated label (the row's gap
  // provides the spacing), matching the old NavItem dot's visual position.
  return (
    <span className={`inline-block size-1.5 shrink-0 rounded-full ${KIND_DOT.new}`}>
      <span className="sr-only">New</span>
    </span>
  );
}

function NavGroup({
  label,
  entries,
  pathname,
  ariaLabel,
}: {
  label?: string;
  entries: NavEntry[];
  pathname: string;
  ariaLabel: string;
}) {
  // Landed since the latest release and listed ahead of the next.
  const { isRecent } = useReleaseMarks();
  // A search that left the group no row drops the group, label and all.
  if (entries.length === 0) return null;
  return (
    // A labelled group (System, Components) gets 16px above it instead of
    // the group's 8px, so each section starts clear of the one before.
    <SidebarGroup className={label ? "pt-4" : undefined}>
      {label && (
        // Foreground, not the component's muted default: on the site the
        // group names are wayfinding, and the counts beside them stay muted.
        <SidebarGroupLabel className="text-foreground">
          {label}
          {/* Styled like the "⌘K" badge in the Search row, so the counts line
              up in the same right-hand column. */}
          <span className="ml-auto flex h-5 min-w-5 items-center justify-center px-1 font-sans text-site-caption tabular-nums text-muted-foreground">
            {entries.filter((e) => !e.soon).length}
          </span>
        </SidebarGroupLabel>
      )}
      {/* A hairline under the label, from the name's first letter (the
          label's 8px padding) to the count's last digit (12px in: the count
          box's 4px padding on top), with 4px before the first row so its
          hover fill clears the line. */}
      {label && <div aria-hidden className="mb-1 ml-2 mr-3 h-px shrink-0 bg-border" />}
      <SidebarMenu aria-label={ariaLabel}>
        {entries.map((entry) => {
          if (entry.soon) {
            return (
              <SidebarMenuItem key={entry.slug}>
                <SidebarMenuButton disabled>{entry.name}</SidebarMenuButton>
                <SidebarMenuBadge>Soon</SidebarMenuBadge>
              </SidebarMenuItem>
            );
          }
          const href = `/docs/${entry.slug}`;
          return (
            <SidebarMenuItem key={entry.slug}>
              <SidebarMenuButton render={<Link href={href} />} isActive={pathname === href}>
                {entry.name}
                {isRecent(entry.slug) && <NewDot />}
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}

const TOP_PAGES: { href: string; name: string; isNew?: boolean }[] = [
  { href: "/", name: "Showcase" },
  { href: "/docs", name: "Introduction" },
  // The page itself is new: dotted by hand, unlike the docs rows, which
  // follow the changelog.
  { href: "/changelog", name: "Changelog", isNew: true },
];

const SYSTEM_ENTRIES: NavEntry[] = [
  ...systemNavList,
  ...systemSoonList.map((e) => ({ ...e, soon: true })),
].sort((a, b) => a.name.localeCompare(b.name));

/** Every page, grouped: the rail's menu, and the floating bar's popover.
 *  `query` (the popover's search field) keeps the rows whose name holds what
 *  was typed and drops the groups left with none; `empty` stands in when no
 *  row is left at all. */
export function SiteNav({ query = "", empty }: { query?: string; empty?: ReactNode }) {
  const pathname = usePathname();
  const typed = query.trim().toLowerCase();
  const keep = <T extends { name: string }>(entries: T[]) =>
    typed ? entries.filter((e) => e.name.toLowerCase().includes(typed)) : entries;
  const top = keep(TOP_PAGES);
  const system = keep(SYSTEM_ENTRIES);
  const components = keep(componentList);
  if (top.length + system.length + components.length === 0) return <>{empty}</>;

  return (
    <>
      {/* Top-level navigation */}
      {top.length > 0 && (
        <SidebarGroup>
          <SidebarMenu aria-label="Main navigation">
            {top.map((page) => (
              <SidebarMenuItem key={page.href}>
                <SidebarMenuButton render={<Link href={page.href} />} isActive={pathname === page.href}>
                  {page.name}
                  {page.isNew && <NewDot />}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      )}

      <NavGroup label="System" entries={system} pathname={pathname} ariaLabel="System navigation" />
      <NavGroup
        label="Components"
        entries={components}
        pathname={pathname}
        ariaLabel="Component navigation"
      />
    </>
  );
}

/** The settings as the small screens show them: "Make them yours", the star
 *  button, and the sentence starting under the heading (no group label to line
 *  up with, unlike the right panel). The floating bar opens them in a
 *  popover; the sheet keeps them for the "[" key in a narrow window. */
export function MobileSettings({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <h2
          className="text-site-title text-foreground leading-none"
          style={{ fontVariationSettings: fontWeights.semibold }}
        >
          Make them yours
        </h2>
        <GitHubStarButton />
      </div>
      {/* 16px on the column's 8: as far under the heading as the copy
          button sits under the sentence. */}
      <SettingsContent inset={false} className="pt-4" />
    </div>
  );
}

/** The site's own navigation rail — the Sidebar component, dogfooded. */
export function SiteSidebar() {
  const { isMobile } = useSidebar();

  return (
    <Sidebar collapsible="offcanvas" bordered={false} rail={false} className="ml-2">
      <SidebarContent className="py-2">
        {/* Below the breakpoint the sheet holds the settings alone (on
            desktop they live in the right panel). */}
        {isMobile && <MobileSettings className="p-4" />}

        {/* Below the breakpoint the floating bar (mobile-nav.tsx) carries
            the pages, their search and the settings. */}
        {!isMobile && (
          <>
            {/* Search: opens the site's command menu (⌘K anywhere). */}
            <SidebarGroup>
              <SiteCommandMenuTrigger />
            </SidebarGroup>

            <SiteNav />
          </>
        )}
      </SidebarContent>

    </Sidebar>
  );
}

export default SiteSidebar;
