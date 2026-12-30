// ---------------------------------------------------------------------------
// Install-grade code generation for sidebar presets. Where the playground's
// buildSidebarPlaygroundCode emits a TEACHING snippet (free identifiers,
// "./components" imports), this emits COMPILABLE files shaped like the
// sidebar-app block: nav-data with the preset's content shape baked in, the
// assembled component importing the shipped blocks, and a provider page.
// tests/preset-install.test.mjs compiles the output across the state space,
// and cross-checks it against the snippet generator's load-bearing classes.
// ---------------------------------------------------------------------------

import { SIDEBAR_ITEMS, SIDEBAR_THREADS } from "@/app/components/demo-data";
import {
  type SidebarPreset,
  ROW_ACTION_SET,
  GROUP_ACTION_SET,
  HEADER_ACTION_SET,
  FOOTER_ACTION_SET,
  L2_ROWS,
  SECTION_LABELS,
  SEARCH_SHORTCUT,
} from "./sidebar-options";

export interface PresetFile {
  path: string;
  type: "registry:component" | "registry:page";
  target: string;
  content: string;
}

const DIR = "components/sidebar-preset";

/** Icon-context keys the generated files may reference — kept to keys that
 *  exist in the shipped icon-context (guarded by tests). */
export const PRESET_ICON_KEYS = [
  "play",
  "home",
  "inbox",
  "calendar",
  "bell",
  "star",
  "plus",
  "pencil",
  "users",
  "settings",
  "moon",
  "folder",
  "more-vertical",
  "sliders-horizontal",
  "chevron-right",
  "user",
  "arrow-left",
  "panel-left",
  "link",
  "x",
] as const;

function navDataFile(p: SidebarPreset): string {
  const l: string[] = [];
  l.push(`// Seed navigation data for the generated sidebar — replace with your own.`);
  if (p.l1Primary === "menu") {
    l.push(`import { type IconName } from "@/lib/icon-context";`);
    l.push(``);
  }
  if (p.l1Primary === "threads") {
    l.push(`export interface NavItem {`);
    l.push(`  label: string;`);
    l.push(`  /** Semantic status: drives the leading dot and screen-reader text. */`);
    l.push(`  status: "active" | "unread" | "idle";`);
    l.push(`  badge?: string;`);
    l.push(`}`);
  } else {
    l.push(`export interface NavItem {`);
    l.push(`  label: string;`);
    l.push(`  /** Key into the icon context (lucide by default). */`);
    l.push(`  icon: IconName;`);
    l.push(`  badge?: string;`);
    l.push(`  active?: boolean;`);
    if (p.l1Children) {
      l.push(`  children?: { label: string; icon: IconName; badge?: string }[];`);
    }
    l.push(`}`);
  }
  l.push(``);
  l.push(`export interface NavSection {`);
  l.push(`  label: string;`);
  l.push(`  items: NavItem[];`);
  l.push(`}`);
  l.push(``);
  const children = p.l1Children && p.l1Primary === "menu";
  const childLit = `[${L2_ROWS.map(
    (c) =>
      `{ label: ${JSON.stringify(c.label)}, icon: "folder"${"badge" in c && c.badge ? `, badge: ${JSON.stringify(c.badge)}` : ""} }`
  ).join(", ")}]`;
  const item = (label: string, extra: string) =>
    `    { label: ${JSON.stringify(label)}${extra}${children ? `, children: ${childLit}` : ""} },`;
  l.push(`export const NAV_SECTIONS: NavSection[] = [`);
  for (const [si, section] of SECTION_LABELS[p.l1Primary].entries()) {
    l.push(`  {`);
    l.push(`    label: ${JSON.stringify(section)},`);
    l.push(`    items: [`);
    // The playground's own rows (app/components/demo-data), split the
    // way it splits them: three in the first section, the rest in the next.
    const part = <T,>(rows: readonly T[]) => rows.slice(si === 0 ? 0 : 3, si === 0 ? 3 : 5);
    if (p.l1Primary === "threads") {
      for (const t of part(SIDEBAR_THREADS)) {
        l.push(
          `    { label: ${JSON.stringify(t.label)}, status: ${JSON.stringify(t.status)}${p.l1Badges && t.badge ? `, badge: ${JSON.stringify(t.badge)}` : ""} },`
        );
      }
    } else {
      for (const row of part(SIDEBAR_ITEMS)) {
        l.push(
          item(
            row.label,
            `, icon: ${JSON.stringify(row.icon)}${p.l1Badges && row.badge ? `, badge: ${JSON.stringify(row.badge)}` : ""}${row.active ? `, active: true` : ""}`
          )
        );
      }
    }
    l.push(`    ],`);
    l.push(`  },`);
  }
  l.push(`];`);
  return l.join("\n") + "\n";
}

/** The action cluster / lone action for a row, install-grade. */
function rowActionLines(count: number, indent: string, guard?: string): string[] {
  if (count === 0) return [];
  const actions = ROW_ACTION_SET.slice(-count);
  const one = (
    a: (typeof ROW_ACTION_SET)[number],
    showOnHover: boolean,
    ind: string
  ): string[] =>
    "menu" in a && a.menu
      ? [
          `${ind}<DropdownMenu>`,
          `${ind}  <DropdownTrigger render={`,
          `${ind}    <SidebarMenuAction${showOnHover ? " showOnHover" : ""} aria-label="More options">`,
          `${ind}      <MoreVerticalIcon />`,
          `${ind}    </SidebarMenuAction>`,
          `${ind}  } />`,
          `${ind}  {/* 240px — the header/footer trigger width */}`,
          `${ind}  <DropdownContent className="min-w-0 w-[240px]" align="start" sideOffset={4}>`,
          `${ind}    <MenuItem index={0} icon={PencilIcon} label="Rename" onSelect={() => {}} />`,
          `${ind}    <MenuItem index={1} icon={LinkIcon} label="Share" onSelect={() => {}} />`,
          `${ind}  </DropdownContent>`,
          `${ind}</DropdownMenu>`,
        ]
      : [
          `${ind}<Tooltip content="${a.label}" side="top">`,
          `${ind}  <SidebarMenuAction${showOnHover ? " showOnHover" : ""} aria-label="${a.label}">`,
          `${ind}    <${a.icon === "plus" ? "PlusIcon" : "PencilIcon"} />`,
          `${ind}  </SidebarMenuAction>`,
          `${ind}</Tooltip>`,
        ];
  const body =
    count === 1
      ? one(actions[0], true, guard ? `${indent}  ` : indent)
      : [
          `${guard ? `${indent}  ` : indent}<SidebarMenuActions showOnHover>`,
          ...actions.flatMap((a) => one(a, false, `${guard ? `${indent}  ` : indent}  `)),
          `${guard ? `${indent}  ` : indent}</SidebarMenuActions>`,
        ];
  if (!guard) return body;
  return [`${indent}{${guard} && (`, ...body, `${indent})}`];
}

function appSidebarFile(p: SidebarPreset): string {
  const loading = p.state === "loading";
  const nests = p.l1Primary === "menu" && p.l1Children && !loading;
  const menuRows = !loading;
  const anyRowActions = !loading && (p.l1Actions > 0 || (nests && p.l2Actions > 0));
  const hasCallout = p.footerCallout !== "none";
  const hasFooter = p.footerPrimary === "dropdown" || p.footerActions > 0 || hasCallout;
  const headerHorizontal = p.headerStack === "horizontal";

  const sidebarParts = [
    "Sidebar",
    "SidebarHeader",
    "SidebarContent",
    ...(hasFooter ? ["SidebarFooter"] : []),
    "SidebarGroup",
    "SidebarGroupLabel",
    ...(p.sectionActions > 0 ? ["SidebarGroupActions", "SidebarGroupAction"] : []),
    "SidebarMenu",
    "SidebarMenuItem",
    // Loading rows are skeletons, but the header's and footer's vertical
    // action rows are still menu buttons.
    ...(menuRows ||
    (!headerHorizontal && p.headerActions > 0) ||
    (p.footerStack !== "horizontal" && p.footerActions > 0)
      ? ["SidebarMenuButton"]
      : []),
    ...(!loading && (p.l1Badges || (nests && p.l2Badges)) ? ["SidebarMenuBadge"] : []),
    ...(anyRowActions ? ["SidebarMenuAction"] : []),
    ...(anyRowActions && Math.max(p.l1Actions, nests ? p.l2Actions : 0) > 1
      ? ["SidebarMenuActions"]
      : []),
    ...(nests ? ["SidebarMenuSub", "SidebarMenuSubItem", "SidebarMenuSubButton"] : []),
    ...(loading ? ["SidebarMenuSkeleton"] : []),
  ];
  // Dedup while keeping order.
  const parts = [...new Set(sidebarParts)];

  const needsDropdown =
    p.headerPrimary === "dropdown" ||
    p.footerPrimary === "dropdown" ||
    anyRowActions; // overflow menu
  const needsTooltip =
    anyRowActions || p.sectionActions > 0 || headerHorizontal || (p.footerStack === "horizontal" && p.footerActions > 0);

  const l: string[] = [];
  l.push(`"use client";`);
  l.push(``);
  l.push(`import { useState } from "react";`);
  l.push(`import {`);
  l.push(`  ${parts.join(",\n  ")},`);
  l.push(`  type SidebarProps,`);
  l.push(`} from "@/components/ui/sidebar";`);
  const needsTooltipGroup =
    (headerHorizontal && p.headerActions > 0) || (p.footerStack === "horizontal" && p.footerActions > 1);
  if (needsTooltip)
    l.push(`import { Tooltip${needsTooltipGroup ? ", TooltipGroup" : ""} } from "@/components/ui/tooltip";`);
  // The icon buttons of a one-row header or footer.
  if (headerHorizontal || (p.footerStack === "horizontal" && p.footerActions > 0))
    l.push(`import { Button } from "@/components/ui/button";`);
  if (!headerHorizontal && p.headerActions > 0) l.push(`import { KeyCaps } from "@/lib/key-cap";`);
  if (needsDropdown) {
    l.push(
      `import { DropdownMenu, DropdownTrigger, DropdownContent } from "@/components/ui/dropdown";`
    );
    l.push(`import { MenuItem } from "@/components/ui/menu-item";`);
  }
  if (nests) {
    l.push(`import { type CSSProperties } from "react";`);
    l.push(`import { motion } from "motion/react";`);
    l.push(`import { spring } from "@/lib/springs";`);
  }
  l.push(`import { useIcons } from "@/lib/icon-context";`);
  if (p.headerPrimary !== "none") {
    l.push(
      `import { SidebarWorkspaceHeader, WorkspaceTile } from "@/components/sidebar-app/workspace-header";`
    );
  }
  if (p.footerPrimary === "dropdown") {
    l.push(`import { SidebarUserFooter } from "@/components/sidebar-app/user-footer";`);
  }
  if (!headerHorizontal) {
    l.push(`import { SidebarSearchField } from "@/components/sidebar-app/search-field";`);
  }
  if (hasCallout) {
    l.push(
      `import { Card, ${p.footerCallout === "banner" ? "CardImage" : "CardMedia"}, CardHeader, CardTitle, CardDescription${p.footerCallout === "inline" ? ", CardGroup" : ""} } from "@/components/ui/card";`
    );
    l.push(`import { surfaceClasses, surfaceHoverClasses } from "@/lib/surface-classes";`);
    l.push(`import { useSurface } from "@/lib/surface-context";`);
    l.push(`import { useShape } from "@/lib/shape-context";`);
    if (p.footerCalloutStacked) l.push(`import { AnimatePresence, motion as m } from "motion/react";`);
    if (p.footerCalloutStacked && !nests) l.push(`import { spring } from "@/lib/springs";`);
  }
  l.push(`import { NAV_SECTIONS } from "@/components/sidebar-preset/nav-data";`);
  l.push(``);

  if (hasCallout) {
    l.push(`const CALLOUTS: { id: number; icon: "panel-left" | "star" | "play"; title: string; desc: string }[] = [`);
    l.push(`  { id: 1, icon: "panel-left", title: "Aurora 2 is here", desc: "Longer context, faster agents" },`);
    if (p.footerCalloutStacked) {
      l.push(`  { id: 2, icon: "star", title: "New workspace roles", desc: "Owner, editor, viewer" },`);
      l.push(`  { id: 3, icon: "play", title: "Dark mode shipped", desc: "Follows your system" },`);
    }
    l.push(`];`);
    if (p.footerCalloutStacked && p.footerCallout === "inline") {
      l.push(`// The pile reads as one family with depth: each card's tile is a step`);
      l.push(`// of the same tint, the front one the strongest.`);
      l.push(`const CALLOUT_TILE_TINTS = [`);
      for (const step of [25, 8, 15]) {
        l.push(`  "bg-[color-mix(in_oklab,var(--fluid-accent,#6B97FF)_${step}%,transparent)]",`);
      }
      l.push(`];`);
    }
    l.push(``);
  }

  l.push(`export function AppSidebar(props: Omit<SidebarProps, "children">) {`);
  if (menuRows) l.push(`  const [active, setActive] = useState("${p.l1Primary === "threads" ? "" : "Home"}");`);
  if (nests) {
    l.push(`  // Nested rows start open; keys are row labels.`);
    l.push(`  const [closedRows, setClosedRows] = useState<Record<string, boolean>>({});`);
  }
  if (hasCallout) {
    l.push(`  const shape = useShape();`);
    l.push(`  const [callouts, setCallouts] = useState(CALLOUTS);`);
    l.push(`  const dismiss = (id: number) => setCallouts((c) => c.filter((x) => x.id !== id));`);
    l.push(`  // The callout rests one surface step above the rail${p.design === "floating" ? ", and a floating\n  // rail is itself a step above the page" : ""}.`);
    l.push(`  const level = Math.min(useSurface() + ${p.design === "floating" ? 2 : 1}, 8);`);
    if (p.footerCalloutStacked) {
      l.push(`  const [expanded, setExpanded] = useState(false);`);
      l.push(`  // Front card's measured height — never an animated "auto".`);
      l.push(`  const [cardH, setCardH] = useState(64);`);
      l.push(`  const collapsedH = cardH + Math.min(callouts.length - 1, 2) * 12;`);
      l.push(`  const expandedH = callouts.length * cardH + (callouts.length - 1) * 4;`);
    }
  }
  l.push(`  const icons = useIcons();`);
  l.push(`  const PlusIcon = icons.plus;`);
  if (anyRowActions || p.sectionActions > 1) l.push(`  const PencilIcon = icons.pencil;`);
  if (anyRowActions) {
    l.push(`  const MoreVerticalIcon = icons["more-vertical"];`);
    l.push(`  const LinkIcon = icons.link;`);
  }
  if (p.sectionActions > 1) l.push(`  const SlidersIcon = icons["sliders-horizontal"];`);
  if (p.sectionActions > 2) l.push(`  const SectionMoreIcon = icons["more-vertical"];`);
  if (nests) l.push(`  const ChevronRightIcon = icons["chevron-right"];`);
  if (headerHorizontal && p.headerActions > 1) l.push(`  const UsersIcon = icons.users;`);
  if (!headerHorizontal && p.headerActions > 1) l.push(`  const UsersIcon = icons.users;`);
  if (p.footerPrimary === "dropdown") {
    l.push(`  const UserIcon = icons.user;`);
    l.push(`  const SettingsIcon = icons.settings;`);
    l.push(`  const ArrowLeftIcon = icons["arrow-left"];`);
  }
  if (p.footerActions > 0) l.push(`  const FooterSettingsIcon = icons.settings;`);
  if (p.footerActions > 1) l.push(`  const MoonIcon = icons.moon;`);
  if (hasCallout && p.footerCallout === "inline" && !p.footerCalloutStacked) l.push(`  const CalloutIcon = icons["panel-left"];`);
  if (headerHorizontal) l.push(`  const SearchIcon = icons.search;`);
  l.push(``);
  l.push(`  return (`);
  l.push(`    <Sidebar${p.design !== "sidebar" ? ` variant="${p.design}"` : ""} {...props}>`);

  // ── Header ──
  l.push(`      <SidebarHeader>`);
  const brand = (indent: string) =>
    p.headerPrimary === "none"
      ? []
      : [
          `${indent}<SidebarWorkspaceHeader`,
          `${indent}  name="Acme Inc"`,
          `${indent}  tile={<WorkspaceTile>A</WorkspaceTile>}`,
          ...(p.headerPrimary === "dropdown"
            ? [
                `${indent}  checkedIndex={0}`,
                `${indent}  menu={`,
                `${indent}    <>`,
                `${indent}      <MenuItem index={0} label="Acme Inc" checked onSelect={() => {}} />`,
                `${indent}      <MenuItem index={1} label="Personal" onSelect={() => {}} />`,
                `${indent}      <MenuItem index={2} icon={PlusIcon} label="New workspace" onSelect={() => {}} />`,
                `${indent}    </>`,
                `${indent}  }`,
              ]
            : []),
          `${indent}/>`,
        ];
  if (headerHorizontal) {
    l.push(`        {/* horizontal: search + actions share the brand line as 24px`);
    l.push(`            buttons, inset pr-1.5 onto the section actions' axis */}`);
    l.push(`        <div className="flex items-center gap-1 pr-1.5">`);
    if (p.headerPrimary === "none") {
      l.push(`          <div className="min-w-0 flex-1" />`);
    } else {
      l.push(`          <div className="min-w-0 flex-1">`);
      l.push(...brand(`            `));
      l.push(`          </div>`);
    }
    const headerGrouped = p.headerActions > 0;
    const hi = headerGrouped ? `            ` : `          `;
    if (headerGrouped) l.push(`          <TooltipGroup>`);
    l.push(`${hi}<Tooltip content="Search" shortcut="${SEARCH_SHORTCUT}" side="bottom">`);
    // The library's own ghost Button, as in the playground: its press
    // and hover are the component's.
    l.push(`${hi}  <Button variant="ghost" size="icon-compact" aria-label="Search" className="size-6 shrink-0">`);
    l.push(`${hi}    <SearchIcon />`);
    l.push(`${hi}  </Button>`);
    l.push(`${hi}</Tooltip>`);
    for (const a of HEADER_ACTION_SET.slice(0, p.headerActions)) {
      const Icon = a.icon === "plus" ? "PlusIcon" : "UsersIcon";
      l.push(`${hi}<Tooltip content="${a.label}" shortcut="${a.shortcut}" side="bottom">`);
      // The library's own ghost Button, as in the playground: its press
      // and hover are the component's.
      l.push(`${hi}  <Button variant="ghost" size="icon-compact" aria-label="${a.label}" className="size-6 shrink-0">`);
      l.push(`${hi}    <${Icon} />`);
      l.push(`${hi}  </Button>`);
      l.push(`${hi}</Tooltip>`);
    }
    if (headerGrouped) l.push(`          </TooltipGroup>`);
    l.push(`        </div>`);
  } else {
    l.push(...brand(`        `));
    l.push(`        {/* search + action rows are ONE block on the menu rows' rhythm */}`);
    l.push(`        <div className="flex flex-col gap-0.5">`);
    l.push(`          <SidebarSearchField />`);
    if (p.headerActions > 0) {
      l.push(`          <SidebarMenu aria-label="Actions">`);
      for (const a of HEADER_ACTION_SET.slice(0, p.headerActions)) {
        const Icon = a.icon === "plus" ? "PlusIcon" : "UsersIcon";
        l.push(`            <SidebarMenuItem>`);
        l.push(`              <SidebarMenuButton icon={${Icon}}>`);
        l.push(`                ${a.label}`);
        l.push(`                {/* shortcut chip, revealed on row hover */}`);
        l.push(`                <span className="ml-auto inline-flex opacity-0 transition-opacity duration-80`);
        l.push(`                  group-hover/menu-item:opacity-100 group-focus-within/menu-item:opacity-100">`);
        l.push(`                  <KeyCaps keys="${a.shortcut}" />`);
        l.push(`                </span>`);
        l.push(`              </SidebarMenuButton>`);
        l.push(`            </SidebarMenuItem>`);
      }
      l.push(`          </SidebarMenu>`);
    }
    l.push(`        </div>`);
  }
  l.push(`      </SidebarHeader>`);

  // ── Content ──
  l.push(``);
  l.push(`      <SidebarContent>`);
  l.push(`        {NAV_SECTIONS${loading ? ".slice(0, 1)" : ""}.map((section) => (`);
  l.push(`          <SidebarGroup key={section.label}${p.sectionsCollapsible ? " collapsible" : ""}>`);
  l.push(`            <SidebarGroupLabel>{section.label}</SidebarGroupLabel>`);
  if (p.sectionActions > 0) {
    l.push(`            <SidebarGroupActions>`);
    for (const [i, a] of GROUP_ACTION_SET.slice(0, p.sectionActions).entries()) {
      const Icon = i === 0 ? "PlusIcon" : i === 1 ? "SlidersIcon" : "SectionMoreIcon";
      l.push(`              <Tooltip content="${a.label}" side="top">`);
      l.push(`                <SidebarGroupAction aria-label="${a.label}">`);
      l.push(`                  <${Icon} />`);
      l.push(`                </SidebarGroupAction>`);
      l.push(`              </Tooltip>`);
    }
    l.push(`            </SidebarGroupActions>`);
  }
  l.push(`            <SidebarMenu>`);
  if (loading) {
    // Four rows of skeleton, whatever the section will hold.
    l.push(`              {Array.from({ length: 4 }, (_, i) => (`);
    l.push(`                <SidebarMenuSkeleton key={i} showIcon />`);
    l.push(`              ))}`);
  } else {
    l.push(`              {section.items.map((item) => (`);
    l.push(`                <SidebarMenuItem key={item.label}>`);
    if (p.l1Primary === "threads") {
      l.push(`                  {/* status drives the dot and the screen-reader "unread" text */}`);
      l.push(`                  <SidebarMenuButton`);
      l.push(`                    status={item.status}`);
      l.push(`                    isActive={item.label === active}`);
      l.push(`                    onClick={() => setActive(item.label)}`);
      l.push(`                  >`);
      l.push(`                    {item.label}`);
      l.push(`                  </SidebarMenuButton>`);
    } else if (nests) {
      l.push(`                  {/* group/parent-row scopes the chevron reveal to the row's own`);
      l.push(`                      button; the pinned gutter keeps it from sliding on hover */}`);
      l.push(`                  <SidebarMenuButton`);
      l.push(`                    icon={icons[item.icon]}`);
      l.push(`                    isActive={item.label === active}`);
      l.push(`                    className={item.children ? "group/parent-row" : undefined}`);
      l.push(`                    aria-expanded={item.children ? !closedRows[item.label] : undefined}`);
      l.push(`                    style={item.children ? ({ "--row-gutter": "var(--row-gutter-hover)" } as CSSProperties) : undefined}`);
      l.push(`                    onClick={() =>`);
      l.push(`                      item.children`);
      l.push(`                        ? setClosedRows((r) => ({ ...r, [item.label]: !r[item.label] }))`);
      l.push(`                        : setActive(item.label)`);
      l.push(`                    }`);
      l.push(`                  >`);
      l.push(`                    {item.label}`);
      l.push(`                    {item.children && (`);
      l.push(`                      <span className="ml-auto -mr-0.5 flex size-6 shrink-0 items-center justify-center">`);
      l.push(`                        <motion.span className="inline-flex"`);
      l.push(`                          animate={{ rotate: closedRows[item.label] ? 0 : 90 }}`);
      l.push(`                          transition={spring.fast}>`);
      l.push(`                          <ChevronRightIcon size={16} strokeWidth={1.5}`);
      l.push(`                            className={\`text-muted-foreground transition-opacity duration-80 \${!closedRows[item.label]`);
      l.push(`                              ? "opacity-0 group-hover/parent-row:opacity-100 group-focus-within/parent-row:opacity-100"`);
      l.push(`                              : "opacity-100"}\`} />`);
      l.push(`                        </motion.span>`);
      l.push(`                      </span>`);
      l.push(`                    )}`);
      l.push(`                  </SidebarMenuButton>`);
    } else {
      l.push(`                  <SidebarMenuButton`);
      l.push(`                    icon={icons[item.icon]}`);
      l.push(`                    isActive={item.label === active}`);
      l.push(`                    onClick={() => setActive(item.label)}`);
      l.push(`                  >`);
      l.push(`                    {item.label}`);
      l.push(`                  </SidebarMenuButton>`);
    }
    if (p.l1Badges) {
      l.push(`                  {item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}`);
    }
    // A row that owns a sub-tree gives its trailing slot to the chevron.
    l.push(
      ...rowActionLines(
        p.l1Actions,
        `                  `,
        nests && p.l1Actions > 0 ? `!item.children` : undefined
      )
    );
    if (nests) {
      l.push(`                  {item.children && (`);
      l.push(`                    <SidebarMenuSub open={!closedRows[item.label]}>`);
      l.push(`                      {item.children.map((child) => (`);
      l.push(`                        <SidebarMenuSubItem key={child.label}>`);
      l.push(
        p.l2Icon
          ? `                          <SidebarMenuSubButton icon={icons[child.icon]} href="/">`
          : `                          <SidebarMenuSubButton href="/">`
      );
      l.push(`                            {child.label}`);
      l.push(`                          </SidebarMenuSubButton>`);
      if (p.l2Badges) {
        l.push(`                          {child.badge && <SidebarMenuBadge>{child.badge}</SidebarMenuBadge>}`);
      }
      l.push(...rowActionLines(p.l2Actions, `                          `));
      l.push(`                        </SidebarMenuSubItem>`);
      l.push(`                      ))}`);
      l.push(`                    </SidebarMenuSub>`);
      l.push(`                  )}`);
    }
    l.push(`                </SidebarMenuItem>`);
    l.push(`              ))}`);
  }
  l.push(`            </SidebarMenu>`);
  l.push(`          </SidebarGroup>`);
  l.push(`        ))}`);
  l.push(`      </SidebarContent>`);

  // ── Footer ──
  if (hasFooter) {
    l.push(``);
    const calloutOnly =
      hasCallout && p.footerPrimary === "none" && p.footerActions === 0 && p.design === "inset";
    l.push(
      calloutOnly
        ? `      {/* nothing under the card — it sits flush on the edge */}\n      <SidebarFooter className="pb-0">`
        : `      <SidebarFooter>`
    );
    if (hasCallout) l.push(...calloutLines(p));
    const userRow = (horizontal: boolean, indent: string) => [
      `${indent}<SidebarUserFooter`,
      `${indent}  name="Jane Doe"`,
      `${indent}  avatar={`,
      `${indent}    <span className="flex size-5 items-center justify-center rounded-full bg-foreground text-[10px] text-background">`,
      `${indent}      J`,
      `${indent}    </span>`,
      `${indent}  }`,
      ...(horizontal ? [`${indent}  className="min-w-0 flex-1"`] : []),
      `${indent}  menu={`,
      `${indent}    <>`,
      `${indent}      <MenuItem index={0} icon={UserIcon} label="Profile" onSelect={() => {}} />`,
      `${indent}      <MenuItem index={1} icon={SettingsIcon} label="Settings" onSelect={() => {}} />`,
      `${indent}      <MenuItem index={2} icon={ArrowLeftIcon} label="Log out" onSelect={() => {}} />`,
      `${indent}    </>`,
      `${indent}  }`,
      `${indent}/>`,
    ];
    if (p.footerStack === "horizontal") {
      if (p.footerPrimary === "dropdown" || p.footerActions > 0) {
        l.push(`        <div className="flex items-center gap-1 pr-1.5">`);
        if (p.footerPrimary === "dropdown") l.push(...userRow(true, `          `));
        const footerGrouped = p.footerActions > 1;
        const fi = footerGrouped ? `            ` : `          `;
        if (footerGrouped) l.push(`          <TooltipGroup>`);
        for (const a of FOOTER_ACTION_SET.slice(0, p.footerActions)) {
          const Icon = a.icon === "settings" ? "FooterSettingsIcon" : "MoonIcon";
          l.push(`${fi}<Tooltip content="${a.label}" side="top">`);
          // The library's own ghost Button, as in the playground: its press
          // and hover are the component's.
          l.push(`${fi}  <Button variant="ghost" size="icon-compact" aria-label="${a.label}" className="size-6 shrink-0">`);
          l.push(`${fi}    <${Icon} />`);
          l.push(`${fi}  </Button>`);
          l.push(`${fi}</Tooltip>`);
        }
        if (footerGrouped) l.push(`          </TooltipGroup>`);
        l.push(`        </div>`);
      }
    } else {
      if (p.footerActions > 0) {
        l.push(`        {/* vertical: actions stack above the user row */}`);
        l.push(`        <SidebarMenu aria-label="Footer actions">`);
        for (const a of FOOTER_ACTION_SET.slice(0, p.footerActions)) {
          const Icon = a.icon === "settings" ? "FooterSettingsIcon" : "MoonIcon";
          l.push(`          <SidebarMenuItem>`);
          l.push(`            <SidebarMenuButton icon={${Icon}}>${a.label}</SidebarMenuButton>`);
          l.push(`          </SidebarMenuItem>`);
        }
        l.push(`        </SidebarMenu>`);
      }
      if (p.footerPrimary === "dropdown") l.push(...userRow(false, `        `));
    }
    l.push(`      </SidebarFooter>`);
  }

  l.push(`    </Sidebar>`);
  l.push(`  );`);
  l.push(`}`);
  return l.join("\n") + "\n";
}

/** Footer callout(s) — the Card resting one surface step above the rail. */
function calloutLines(p: SidebarPreset): string[] {
  const inline = p.footerCallout === "inline";
  const l: string[] = [];
  const cardClass = (ind: string, stacked = false) => [
    `${ind}  // Where the callout leads: the whole card is the link.`,
    `${ind}  href="/"`,
    stacked ? `${ind}  label={\`\${c.title}: \${c.desc}\`}` : `${ind}  label="Aurora 2 is here: longer context, faster agents"`,
    // The icon row drops the card's 60px floor and tightens its inset:
    // there is one line of text beside the icon, nothing to give room to.
    `${ind}  className={\`\${shape.container} overflow-hidden transition-[background-color,box-shadow]`,
    `${ind}    duration-80 \${surfaceClasses(level, 2)} \${surfaceHoverClasses(level + 1, 3)}`,
    // A card in the pile drops the floor either way: the pile's height is
    // the front card's.
    `${ind}    shadow-[var(--shadow-2-inset)] hover:shadow-[var(--shadow-3-inset)]${stacked ? " min-h-0" : ""}${inline ? (stacked ? " pl-2.5" : " min-h-0 pl-2.5") : ""}\`}`,
  ];
  const media = (ind: string, stacked = false) =>
    p.footerCallout === "banner"
      ? `${ind}  {/* swap for your artwork */}\n${ind}  <CardImage src="/banner.png" className="aspect-[2/1] max-h-28" />`
      : stacked
        ? // Accent on the glyph; the tinted tile carries the step.
          `${ind}  <CardMedia icon={icons[c.icon]} size={18} accent className={CALLOUT_TILE_TINTS[CALLOUTS.findIndex((x) => x.id === c.id)] ?? CALLOUT_TILE_TINTS[2]} />`
        : `${ind}  <CardMedia icon={CalloutIcon} size={18} />`;
  const header = (ind: string, dynamic: boolean) => [
    inline ? `${ind}  <CardHeader className="gap-[2px] py-3">` : `${ind}  <CardHeader className="gap-0 pt-3">`,
    `${ind}    <CardTitle className="truncate">${dynamic ? "{c.title}" : "Aurora 2 is here"}</CardTitle>`,
    `${ind}    <CardDescription className="truncate text-[length:var(--fs-caption,12px)] leading-[var(--lh-caption,16px)]">${dynamic ? "{c.desc}" : "Longer context, faster agents"}</CardDescription>`,
    `${ind}  </CardHeader>`,
  ];
  if (!p.footerCalloutStacked) {
    l.push(`        {callouts.length > 0 && (`);
    if (inline) {
      l.push(`          <CardGroup orientation="inline" fluidHover={false}>`);
    }
    const ind = inline ? `          ` : `        `;
    l.push(`${ind}  <Card size="compact" dismissible onDismiss={() => dismiss(1)}`);
    l.push(...cardClass(ind));
    l.push(`${ind}  >`);
    l.push(media(ind));
    l.push(...header(ind, false));
    l.push(`${ind}  </Card>`);
    if (inline) l.push(`          </CardGroup>`);
    l.push(`        )}`);
    return l;
  }
  l.push(`        {/* sonner-style pile: cards peek 12px apiece behind the front one,`);
  l.push(`            scaling 0.05 a step, two peeks max${inline ? "; hover fans it out" : ""} */}`);
  l.push(`        <m.div className="relative"`);
  l.push(
    inline
      ? `          animate={{ height: expanded ? expandedH : collapsedH }}`
      : `          animate={{ height: collapsedH }}`
  );
  l.push(`          transition={{ ...spring.moderate, bounce: 0 }}`);
  if (inline) {
    l.push(`          onMouseEnter={() => setExpanded(true)} onMouseLeave={() => setExpanded(false)}`);
  }
  l.push(`        >`);
  l.push(`          <AnimatePresence initial={false}>`);
  l.push(`            {callouts.map((c, i) => (`);
  l.push(`              <m.div key={c.id} className="absolute inset-x-0 bottom-0"`);
  l.push(`                style={{ transformOrigin: "bottom center", zIndex: 100 - i }}`);
  l.push(`                initial={{ opacity: 0, y: 14, scale: 0.96 }}`);
  l.push(
    inline
      ? `                animate={expanded\n                  ? { y: -i * (cardH + 4), scale: 1, opacity: 1 }\n                  : { y: -Math.min(i, 2) * 12, scale: 1 - Math.min(i, 2) * 0.05,\n                      opacity: i <= 2 ? 1 : 0 }}`
      : `                animate={{ y: -Math.min(i, 2) * 12, scale: 1 - Math.min(i, 2) * 0.05,\n                  opacity: i <= 2 ? 1 : 0 }}`
  );
  l.push(`                exit={{ opacity: 0, scale: 0.9, transition: spring.moderate.exit }}`);
  l.push(`                transition={spring.moderate}`);
  l.push(`                ref={i === 0 ? (el) => { if (el) setCardH(el.offsetHeight); } : undefined}`);
  l.push(`              >`);
  if (inline) l.push(`                <CardGroup orientation="inline" fluidHover={false}>`);
  const ind = inline ? `                ` : `              `;
  l.push(`${ind}  <Card size="compact" dismissible onDismiss={() => dismiss(c.id)}`);
  l.push(...cardClass(ind, true));
  l.push(`${ind}  >`);
  l.push(media(ind, true));
  l.push(...header(ind, true));
  l.push(`${ind}  </Card>`);
  if (inline) l.push(`                </CardGroup>`);
  l.push(`              </m.div>`);
  l.push(`            ))}`);
  l.push(`          </AnimatePresence>`);
  l.push(`        </m.div>`);
  return l;
}

function pageFile(p: SidebarPreset): string {
  const l: string[] = [];
  const providers: [string, string][] = [];
  if (p.shape !== "rounded") providers.push(["ShapeProvider", ` defaultShape="${p.shape}"`]);
  if (p.size === "compact") providers.push(["SizeProvider", ` size="compact"`]);
  l.push(`"use client";`);
  l.push(``);
  l.push(`import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";`);
  l.push(`import { AppSidebar } from "@/components/sidebar-preset/app-sidebar";`);
  l.push(`import { SidebarInsetTopbar } from "@/components/sidebar-app/inset-topbar";`);
  if (p.shape !== "rounded") l.push(`import { ShapeProvider } from "@/lib/shape-context";`);
  if (p.size === "compact") l.push(`import { SizeProvider } from "@/lib/size-context";`);
  l.push(``);
  l.push(`// Generated from a fluidfunctionalism.com playground preset.`);
  l.push(`// State persists to the "sidebar_state" cookie — read it in a server`);
  l.push(`// layout for a flicker-free default:`);
  l.push(`//   const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";`);
  l.push(``);
  l.push(`export default function Page() {`);
  l.push(`  return (`);
  let ind = `    `;
  for (const [name, props] of providers) {
    l.push(`${ind}<${name}${props}>`);
    ind += `  `;
  }
  l.push(
    `${ind}<SidebarProvider${p.collapsedBehavior !== "none" ? ` peek="${p.collapsedBehavior}"` : ""}${p.state === "closed" ? ` defaultOpen={false}` : ""}>`
  );
  l.push(`${ind}  <AppSidebar />`);
  l.push(`${ind}  <SidebarInset>`);
  l.push(`${ind}    <SidebarInsetTopbar />`);
  l.push(`${ind}    <main className="flex flex-1 flex-col gap-4 p-4">{/* your page */}</main>`);
  l.push(`${ind}  </SidebarInset>`);
  l.push(`${ind}</SidebarProvider>`);
  for (const [name] of [...providers].reverse()) {
    ind = ind.slice(2);
    l.push(`${ind}</${name}>`);
  }
  l.push(`  );`);
  l.push(`}`);
  return l.join("\n") + "\n";
}

export function generateSidebarPresetFiles(p: SidebarPreset): PresetFile[] {
  return [
    {
      path: `${DIR}/nav-data.ts`,
      type: "registry:component",
      target: `${DIR}/nav-data.ts`,
      content: navDataFile(p),
    },
    {
      path: `${DIR}/app-sidebar.tsx`,
      type: "registry:component",
      target: `${DIR}/app-sidebar.tsx`,
      content: appSidebarFile(p),
    },
    {
      path: "app/sidebar/page.tsx",
      type: "registry:page",
      target: "app/sidebar/page.tsx",
      content: pageFile(p),
    },
  ];
}

/** Registry dependencies the generated files need, as plain names — the
 *  route flavors them with the same helpers postbuild uses. */
export function presetRegistryDeps(p: SidebarPreset): string[] {
  const deps = new Set<string>(["utils", "icon-context", "size-context", "sidebar", "tooltip", "key-cap", "sidebar-inset-topbar"]);
  if (p.headerPrimary !== "none") deps.add("sidebar-workspace-header");
  if (p.footerPrimary === "dropdown") deps.add("sidebar-user-footer");
  if (p.headerStack === "vertical") deps.add("sidebar-search-field");
  if (
    p.headerPrimary === "dropdown" ||
    p.footerPrimary === "dropdown" ||
    p.l1Actions > 0 ||
    (p.l1Primary === "menu" && p.l1Children && p.l2Actions > 0)
  ) {
    deps.add("dropdown");
  }
  if (p.footerCallout !== "none") {
    deps.add("card");
    deps.add("surface-classes");
    deps.add("surface-context");
    deps.add("shape-context");
    deps.add("springs");
  }
  if (p.l1Primary === "menu" && p.l1Children) deps.add("springs");
  if (p.headerStack === "horizontal" || (p.footerStack === "horizontal" && p.footerActions > 0)) deps.add("button");
  if (p.shape !== "rounded") deps.add("shape-context");
  return [...deps];
}

/** npm dependencies beyond what registryDependencies pull transitively. */
export function presetNpmDeps(p: SidebarPreset): string[] {
  const deps = new Set<string>(["lucide-react"]);
  if ((p.l1Primary === "menu" && p.l1Children) || p.footerCalloutStacked) {
    deps.add("motion");
  }
  return [...deps];
}
