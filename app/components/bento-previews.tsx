"use client";

import { Fragment, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { slideVariants, useSlideDirection } from "@/lib/docs/slide-direction";
import { useCardArt } from "@/lib/docs/playgrounds/card";
import { accentHexOf, accentSwatches, useAccent } from "@/lib/docs/accent";
import { CarouselDots } from "@/registry/default/carousel-dots";
import Image from "next/image";
import { useIcon, useIcons } from "@/lib/icon-context";
import { fontWeights } from "@/lib/font-weight";
import { useNarrowFrame } from "@/lib/use-narrow-frame";
import { SizeProvider } from "@/lib/size-context";
import { ChatMessage } from "@/registry/default/chat-message";
import { TableOfContents } from "@/registry/default/table-of-contents";
import {
  ACCORDION_ITEMS,
  BADGE_ITEMS,
  BUTTON_ITEMS,
  CHECKBOX_ITEMS,
  DIALOG_COPY,
  DROPDOWN_ITEMS,
  INPUT_FIELDS,
  RADIO_DEFAULT,
  RADIO_ITEMS,
  SELECT_DEFAULT,
  SELECT_PLACEHOLDER,
  SELECT_ROLES,
  SIDEBAR_THREADS,
  SLIDER_OPACITY,
  SLIDER_VOLUME,
  SWITCH_ITEMS,
  TABLE_COLUMNS,
  TABLE_ROWS,
  TOOLTIP_COPY,
} from "@/app/components/demo-data";

import {
  AccordionGroup,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/registry/radix/accordion";
import { Badge } from "@/registry/default/badge";
import {
  Breadcrumb,
  BreadcrumbButton,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  useBreadcrumbCollapse,
} from "@/registry/default/breadcrumb";
import { BREADCRUMB_MENU_CLASS, EllipsisMenu } from "@/lib/docs/playgrounds/breadcrumb";
import {
  useDataTable,
  DataTable,
  DataTableColumnHeader,
  DataTableSearch,
  DataTableViewOptions,
  DataTablePagination,
  selectColumn,
  type ColumnDef,
} from "@/registry/default/data-table";
import {
  buildRows,
  formatDay,
  PRIMITIVE_COLOR,
  type ComponentRow,
} from "@/lib/docs/playgrounds/data-table";
import {
  DropdownMenu as FlavoredDropdownMenu,
  DropdownTrigger as FlavoredDropdownTrigger,
  DropdownContent as FlavoredDropdownContent,
} from "@/components/flavored/dropdown";
import {
  Banner,
  BannerTitle,
  BannerDescription,
  BannerActions,
  BannerAction,
} from "@/registry/default/banner";
import { Button } from "@/registry/radix/button";
import {
  Card,
  CardGroup,
  CardHeader,
  CardTitle,
  CardMedia,
} from "@/registry/default/card";
import { InputMessage } from "@/registry/default/input-message";
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarHeader,
  SidebarFooter,
  SidebarInput,
  SidebarInset,
} from "@/components/flavored/sidebar";
import {
  CheckboxGroup,
  CheckboxItem,
} from "@/registry/radix/checkbox-group";
import { ColorPicker, ColorPickerPortalContainer } from "@/registry/default/color-picker";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/registry/radix/dialog";
import { Dropdown } from "@/components/flavored/dropdown";
import { MenuItem } from "@/registry/default/menu-item";
import { InputCopy } from "@/registry/default/input-copy";
import { InputGroup, InputField } from "@/registry/default/input-group";
import { RadioGroup, RadioItem } from "@/registry/radix/radio-group";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "@/components/flavored/select";
import {
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
  type ComboboxItemData,
} from "@/components/flavored/combobox";
import {
  COMBOBOX_COMPONENTS,
  COMBOBOX_COPY,
  COMBOBOX_DEFAULT_VALUES,
} from "@/lib/preset/combobox-options";
import {
  CommandMenu,
  CommandMenuInput,
  CommandMenuList,
  CommandMenuEmpty,
} from "@/registry/default/command-menu";
import {
  COMMAND_MENU_COPY,
  COMMAND_MENU_SUGGESTIONS,
  useCommandMenuItems,
} from "@/lib/docs/command-menu-items";
import { Elevated } from "@/lib/elevated";
import { Calendar, type DateRange } from "@/components/ui/calendar";
import { DatePicker } from "@/components/ui/date-picker";
import { BentoTileContext } from "@/app/components/bento-card";
import { usePreviewPlayback } from "@/lib/docs/preview-playback";
import { cn } from "@/lib/utils";
import { KeyCaps } from "@/lib/key-cap";
import { useShape } from "@/lib/shape-context";
import { Slider } from "@/registry/radix/slider";
import { Switch } from "@/registry/radix/switch";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/registry/default/table";
import {
  Tabs,
  TabsItem,
} from "@/components/flavored/tabs";
import { ThinkingIndicator } from "@/registry/default/thinking-indicator";
import {
  ThinkingSteps,
  ThinkingStepsHeader,
  ThinkingStepsContent,
  ThinkingStep,
  ThinkingStepDetails,
  ThinkingStepSources,
  ThinkingStepSource,
} from "@/components/flavored/thinking-steps";
import { Tooltip, TooltipGroup } from "@/registry/radix/tooltip";
import {
  AskUserQuestions,
  type AskUserQuestion,
} from "@/registry/default/ask-user-questions";
import { demoToday } from "@/lib/demo-today";
import { KbdGroup } from "@/registry/default/kbd";
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldScrubArea,
} from "@/registry/default/number-field";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggle,
} from "@/registry/default/toolbar";
import { MusicPlayer } from "@/registry/default/music-player";
import { DEMO_TRACKS } from "@/lib/docs/music-player-tracks";
import {
  Autocomplete,
  AutocompleteInput,
  AutocompleteContent,
  AutocompleteList,
  AutocompleteEmpty,
} from "@/components/flavored/autocomplete";

function InputMessagePreview() {
  const [value, setValue] = useState("");
  return (
    <div className="w-full max-w-[440px]">
      <InputMessage
        value={value}
        onValueChange={setValue}
        onSend={() => setValue("")}
        placeholderSuggestion="Why is every other input box so stiff?"
      />
    </div>
  );
}

function CardPreview() {
  // The Card page's logo art, in the visitor's accent.
  const { thumb } = useCardArt();
  const items = ["Fluid motion", "Accessible", "Yours to theme", "Fluid hover"];
  // A medium tile: 4 compact inline rows (avatar and title) under one fluid
  // hover, divided by hairlines. The descriptions stay on the docs page:
  // with them the 4 rows outgrow the tile's stage.
  return (
    <div className="w-full max-w-[520px]">
      <CardGroup orientation="inline" fluidHover>
        {items.map((title) => (
          <Card
            key={title}
            label={title}
            size="compact"
            // 4 rows must share a 300px tile row with the stage padding and
            // the footer: 52px rows instead of the compact row's 60px minimum.
            className="min-h-[52px] py-1.5"
            onClick={() => {}}
          >
            <CardMedia logo={thumb} size={28} />
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </CardGroup>
    </div>
  );
}

function AccordionPreview() {
  return (
    <div className="w-full max-w-[420px]">
      <AccordionGroup type="single" defaultValue="item-1" className="w-full">
        {ACCORDION_ITEMS.map((item, i) => (
          <AccordionItem key={item.value} value={item.value} index={i}>
            <AccordionTrigger>{item.title}</AccordionTrigger>
            <AccordionContent>{item.content}</AccordionContent>
          </AccordionItem>
        ))}
      </AccordionGroup>
    </div>
  );
}

const CAROUSEL_SLIDES = ["Inbox", "Drafts", "Sent", "Archive"];

/** A small carousel on the dots' built-in autoplay: the current pill fills,
 *  then the next slide comes in from the right. A dot picked by hand slides
 *  the label from its side. Hover the slide to pause. */
function CarouselDotsPreview() {
  const shape = useShape();
  const { slide, direction, onValueChange, markByHand } = useSlideDirection();
  const [hovering, setHovering] = useState(false);
  const playback = usePreviewPlayback();
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`grid h-16 w-48 place-items-center overflow-hidden border border-border/60 bg-background ${shape.container}`}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.span
            key={slide}
            className="col-start-1 row-start-1 text-site-body text-foreground"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            {CAROUSEL_SLIDES[slide]}
          </motion.span>
        </AnimatePresence>
      </div>
      <div {...markByHand}>
        <CarouselDots
          count={CAROUSEL_SLIDES.length}
          value={slide}
          onValueChange={onValueChange}
          autoplay={{ duration: 2400, paused: hovering || !playback }}
          getLabel={(i) => `Show ${CAROUSEL_SLIDES[i]}`}
        />
      </div>
    </div>
  );
}

function BadgePreview() {
  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {BADGE_ITEMS.map((item) => (
        <Badge key={item.label} variant="dot" color={item.color}>
          {item.label}
        </Badge>
      ))}
    </div>
  );
}

function ButtonPreview() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {BUTTON_ITEMS.map((item) => (
        <Button key={item.label} variant={item.variant} size="sm">
          {item.label}
        </Button>
      ))}
    </div>
  );
}

function CheckboxPreview() {
  // Two neighbours start checked, so the tile shows the merged selection fill.
  const [checked, setChecked] = useState<Set<number>>(() => new Set([1, 2]));
  return (
    <div className="w-full max-w-[220px]">
      <CheckboxGroup checkedIndices={checked}>
        {CHECKBOX_ITEMS.map((item, i) => (
          <CheckboxItem
            key={item.id}
            index={i}
            label={item.label}
            checked={checked.has(i)}
            onToggle={() => {
              setChecked((prev) => {
                const next = new Set(prev);
                if (next.has(i)) next.delete(i);
                else next.add(i);
                return next;
              });
            }}
          />
        ))}
      </CheckboxGroup>
    </div>
  );
}

function DialogPreview() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">{DIALOG_COPY.trigger}</Button>
      </DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{DIALOG_COPY.title}</DialogTitle>
          <DialogDescription>{DIALOG_COPY.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{DIALOG_COPY.cancel}</Button>
          </DialogClose>
          <Button>{DIALOG_COPY.confirm}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const BREADCRUMB_STEPS = ["Home", "Projects", "Website", "Design"];
const BREADCRUMB_SECTIONS = ["Drafts", "Published", "Archive"];

/** The trail fits its tile: middle steps fold behind the ellipsis as the
 *  tile narrows, and the last step opens a menu on hover. */
function BreadcrumbPreview() {
  const [section, setSection] = useState(0);
  const { listRef, hidden } = useBreadcrumbCollapse({ count: BREADCRUMB_STEPS.length + 2 });
  const shown = BREADCRUMB_STEPS.filter((_, i) => i === 0 || i > hidden);
  const stay = (e: React.MouseEvent<HTMLAnchorElement>) => e.preventDefault();
  return (
    <div className="w-full max-w-[420px]">
      <Breadcrumb>
        <BreadcrumbList ref={listRef} className="justify-center">
          {shown.map((label, i) => (
            <Fragment key={label}>
              <BreadcrumbItem>
                <BreadcrumbLink href="/" onClick={stay}>{label}</BreadcrumbLink>
              </BreadcrumbItem>
              {i === 0 && hidden > 0 && (
                <BreadcrumbItem>
                  <EllipsisMenu hidden={BREADCRUMB_STEPS.slice(1, hidden + 1)} />
                </BreadcrumbItem>
              )}
            </Fragment>
          ))}
          <BreadcrumbItem>
            <FlavoredDropdownMenu>
              <FlavoredDropdownTrigger
                openOnHover
                render={<BreadcrumbButton>{BREADCRUMB_SECTIONS[section]}</BreadcrumbButton>}
              />
              <FlavoredDropdownContent
                checkedIndex={section}
                className={BREADCRUMB_MENU_CLASS}
              >
                {BREADCRUMB_SECTIONS.map((label, i) => (
                  <MenuItem
                    key={label}
                    index={i}
                    label={label}
                    checked={section === i}
                    onSelect={() => setSection(i)}
                  />
                ))}
              </FlavoredDropdownContent>
            </FlavoredDropdownMenu>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbPage>Roadmap.md</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

function DropdownPreview() {
  const icons = useIcons();
  const [selected, setSelected] = useState<number | null>(0);
  return (
    <div className="w-full max-w-[280px]">
      <Dropdown checkedIndex={selected ?? undefined}>
        {DROPDOWN_ITEMS.map((item, i) => (
          <MenuItem
            key={item.value}
            index={i}
            icon={icons[item.icon]}
            label={item.label}
            checked={selected === i}
            onSelect={() => setSelected(selected === i ? null : i)}
          />
        ))}
      </Dropdown>
    </div>
  );
}

function InputCopyPreview() {
  return (
    <div className="w-full max-w-[420px] relative z-10">
      <InputCopy value="npx shadcn@latest registry add @fluid" />
    </div>
  );
}

function InputGroupPreview() {
  const icons = useIcons();
  const [values, setValues] = useState<Record<string, string>>({});
  return (
    <div className="w-full max-w-[320px]">
      <InputGroup>
        {INPUT_FIELDS.map((field, i) => (
          <InputField
            key={field.key}
            index={i}
            label={field.label}
            placeholder={field.placeholder}
            icon={icons[field.icon]}
            value={values[field.key] ?? ""}
            onChange={(v) => setValues((prev) => ({ ...prev, [field.key]: v }))}
          />
        ))}
      </InputGroup>
    </div>
  );
}

function RadioGroupPreview() {
  const [value, setValue] = useState<string>(RADIO_DEFAULT);
  return (
    <div className="w-full max-w-[220px]">
      <RadioGroup value={value} onValueChange={setValue}>
        {RADIO_ITEMS.map((item, i) => (
          <RadioItem key={item.value} value={item.value} index={i} label={item.label} />
        ))}
      </RadioGroup>
    </div>
  );
}

function SelectPreview() {
  const [value, setValue] = useState<string>(SELECT_DEFAULT);
  return (
    <div className="w-full max-w-[280px]">
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger placeholder={SELECT_PLACEHOLDER} variant="bordered" />
        <SelectContent>
          {SELECT_ROLES.map((role, i) => (
            <SelectItem key={role} index={i} value={role}>
              {role}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// A stay already picked across the month break, so the band shows from the
// first frame; 2 months side by side once the tile is wide enough. Cells
// shrink to 30px so a 6-week month fits the 300px row.
function CalendarPreview() {
  const narrow = useNarrowFrame();
  const [range, setRange] = useState<DateRange | undefined>(() => {
    const today = demoToday();
    return { from: addDays(today, 3), to: addDays(today, 8) };
  });
  return (
    <Calendar
      mode="range"
      numberOfMonths={narrow ? 1 : 2}
      orientation="horizontal"
      cellSize={30}
      selected={range}
      onSelect={setRange}
    />
  );
}

function DatePickerPreview() {
  const [date, setDate] = useState<Date | undefined>(demoToday);
  return (
    <div className="flex w-full max-w-[280px] justify-center">
      <DatePicker value={date} onValueChange={setDate} />
    </div>
  );
}

// Mirrors the Combobox playground's default (multiple, chips field,
// bordered, no icon) with two chips already in.
function ComboboxPreview() {
  const [values, setValues] = useState<string[]>(COMBOBOX_DEFAULT_VALUES);
  const items: readonly ComboboxItemData[] = COMBOBOX_COMPONENTS;
  return (
    <div className="w-full max-w-[280px]">
      <Combobox multiple items={items} value={values} onValueChange={setValues}>
        <ComboboxChips placeholder={COMBOBOX_COPY.placeholderMultiple} className="w-full" />
        <ComboboxContent>
          <ComboboxEmpty>{COMBOBOX_COPY.empty}</ComboboxEmpty>
          <ComboboxList>
            {(item) => {
              const v = typeof item === "string" ? item : item.value;
              const label = typeof item === "string" ? item : item.label;
              return (
                <ComboboxItem key={v} value={v}>
                  {label}
                </ComboboxItem>
              );
            }}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

function SliderPreview() {
  const [basic, setBasic] = useState<number>(SLIDER_OPACITY.initial);
  const [volume, setVolume] = useState<number>(SLIDER_VOLUME.initial);
  return (
    <div className="flex flex-col gap-8 w-full max-w-[280px]">
      <div className="flex flex-col gap-1.5 w-full">
        <div className="flex items-center justify-between text-site-body">
          <span className="text-muted-foreground">{SLIDER_OPACITY.label}</span>
          <span className="text-muted-foreground tabular-nums">{basic}</span>
        </div>
        <Slider value={basic} onChange={(v) => setBasic(v as number)} showValue={false} />
      </div>
      <Slider
        variant="scrubber"
        label={SLIDER_VOLUME.label}
        value={volume}
        onChange={(v) => setVolume(v as number)}
        min={0}
        max={100}
        formatValue={(v) => `${v}%`}
      />
    </div>
  );
}

function SwitchPreview() {
  const [on, setOn] = useState<Set<string>>(
    () => new Set(SWITCH_ITEMS.filter((item) => item.initial).map((item) => item.id))
  );
  return (
    <div className="flex flex-col gap-3">
      {SWITCH_ITEMS.map((item) => (
        <Switch
          key={item.id}
          label={item.label}
          checked={on.has(item.id)}
          onToggle={() =>
            setOn((prev) => {
              const next = new Set(prev);
              if (next.has(item.id)) next.delete(item.id);
              else next.add(item.id);
              return next;
            })
          }
        />
      ))}
    </div>
  );
}

function CommandMenuPreview() {
  const shape = useShape();
  const items = useCommandMenuItems();
  // The tile shows the essence: the field, the suggested rows with their
  // caps, and the rows fading into the list's scroll edge. Tabs and the hint
  // footer stay on the docs page. A large tile, so the panel runs tall
  // enough to show the first groups; its own height caps the list.
  return (
    <Elevated
      offset={2}
      shadowLevel={3}
      className={cn("flex max-h-[440px] w-full max-w-[520px] flex-col overflow-hidden", shape.container)}
    >
      <CommandMenu items={items} suggestions={COMMAND_MENU_SUGGESTIONS}>
        <CommandMenuInput placeholder={COMMAND_MENU_COPY.placeholder} />
        <CommandMenuList>
          <CommandMenuEmpty>{COMMAND_MENU_COPY.empty}</CommandMenuEmpty>
        </CommandMenuList>
      </CommandMenu>
    </Elevated>
  );
}

// A short page in the tile with its rail in the left margin: rest on the
// rail for the list, click a section to scroll there. The headings' ids are
// the tile's own, so they never meet the docs page's.
const TOC_SECTIONS = [
  ["Springs", "Every motion runs on 1 of 3 springs, picked by how far it travels."],
  ["Quick exits", "What leaves goes faster than it came, and never bounces."],
  ["Fluid hover", "1 highlight glides from row to row under your pointer."],
  ["Steady weight", "A label gets heavier without moving the words around it."],
  ["Surfaces", "Menus and cards stack on a ladder of surfaces, in light and in dark."],
  ["2 flavors", "Radix or Base UI, with the same props."],
] as const;

function TableOfContentsPreview() {
  return (
    <div className="relative size-full">
      <div className="scroll-fade h-full overflow-y-auto py-8 pl-16 pr-8">
        <article className="typeset typeset-compact max-w-sm">
          {TOC_SECTIONS.map(([title, body], i) => (
            <Fragment key={title}>
              <h3 id={`showcase-toc-${i}`}>{title}</h3>
              <p>{body}</p>
            </Fragment>
          ))}
        </article>
      </div>
      <TableOfContents
        className="absolute left-6 top-1/2 -translate-y-1/2"
        items={TOC_SECTIONS.map(([title], i) => ({ id: `showcase-toc-${i}`, label: title }))}
      />
    </div>
  );
}

function TablePreview() {
  const inTile = useContext(BentoTileContext);
  return (
    <div className="w-full max-w-[420px]">
      <Table>
        <TableHeader>
          <TableRow>
            {TABLE_COLUMNS.map((col) => (
              <TableHead key={col}>{col}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {/* 4 rows fit a tile's stage; the /demo stage and the
              /compare pair keep all 7, matching the shadcn original. */}
          {(inTile ? TABLE_ROWS.slice(0, 4) : TABLE_ROWS).map((row, i) => (
            <TableRow key={row[0]} index={i}>
              {row.map((cell) => (
                <TableCell key={cell}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// The library listing itself, as on the DataTable docs page: newest first,
// with search, the columns menu, selection, and pages.
const DATA_TABLE_COLUMNS: ColumnDef<ComponentRow>[] = [
  selectColumn<ComponentRow>(),
  {
    accessorKey: "name",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Component" />,
    meta: { label: "Component" },
    enableHiding: false,
  },
  {
    accessorKey: "primitives",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Primitives" />,
    cell: ({ row }) => (
      <span className="flex h-[1lh] items-center">
        <Badge variant="ghost" color={PRIMITIVE_COLOR[row.original.primitives]}>
          {row.original.primitives}
        </Badge>
      </span>
    ),
    meta: { label: "Primitives" },
  },
  {
    accessorKey: "props",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Props" />,
    meta: { label: "Props", className: "tabular-nums" },
  },
  {
    accessorKey: "added",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Added" />,
    cell: ({ row }) => formatDay(row.original.added),
    meta: { label: "Added", className: "tabular-nums whitespace-nowrap w-full" },
  },
];

function DataTablePreview() {
  const [data] = useState(buildRows);
  const table = useDataTable({
    data,
    columns: DATA_TABLE_COLUMNS,
    pageSize: 8,
    getRowId: (row) => row.slug,
    initialState: { sorting: [{ id: "added", desc: true }] },
  });
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-3">
      <div className="flex items-center gap-2">
        <TooltipGroup>
          <DataTableSearch table={table} column="name" placeholder="Search components…" />
          <DataTableViewOptions table={table} className="ml-auto" />
        </TooltipGroup>
      </div>
      <DataTable
        table={table}
        reorderColumns
        empty={{ title: "No components match", description: "Try a name like Dialog or Tabs." }}
      />
      <DataTablePagination table={table} pageSizes={[8, 16, 32]} />
    </div>
  );
}

function TabsPreview() {
  const Home = useIcon("home");
  const MessageCircle = useIcon("message-circle");
  const Inbox = useIcon("inbox");
  const [tab, setTab] = useState(0);
  const items = [
    { icon: Home, label: "Home" },
    { icon: MessageCircle, label: "Chat" },
    { icon: Inbox, label: "Inbox" },
  ];
  return (
    <div className="w-fit mx-auto">
      <Tabs idPrefix="bento-tabs" selectedIndex={tab} onSelect={setTab} activeLabel aria-label="Navigation">
        {items.map((item, i) => (
          <TabsItem key={item.label} index={i} icon={item.icon} label={item.label} />
        ))}
      </Tabs>
    </div>
  );
}

function BannerPreview() {
  // Dismissing collapses it; it comes back a beat later so the tile never
  // sits empty.
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (open) return;
    const id = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(id);
  }, [open]);
  return (
    <div className="w-full max-w-[440px]">
      <Banner status="info" dismissible open={open} onDismiss={() => setOpen(false)}>
        <BannerTitle>The registry has new components</BannerTitle>
        <BannerDescription>Run the install command again to pull the latest versions.</BannerDescription>
        <BannerActions>
          <BannerAction variant="primary">Copy command</BannerAction>
          <BannerAction variant="ghost">Later</BannerAction>
        </BannerActions>
      </Banner>
    </div>
  );
}

function ThinkingIndicatorPreview() {
  return <ThinkingIndicator />;
}

// Same eight questions as the docs page's first "Example" section, so the
// home-page bento card and demo slide stay in sync with the canonical demo
// the docs link to.
const askUserExampleQuestions: AskUserQuestion[] = [
  {
    id: "role",
    title: "How do you plan to use Fluid Functionalism?",
    options: [
      { id: "design", title: "Designer", description: "Prototyping flows and pages" },
      { id: "eng", title: "Engineer", description: "Shipping production UI" },
      { id: "pm", title: "PM", description: "Aligning the team on patterns" },
      { id: "founder", title: "Founder", description: "Bootstrapping a product" },
    ],
  },
  {
    id: "shape",
    title: "Which shape language fits your brand?",
    options: [
      { id: "rounded", title: "Rounded", description: "Soft, familiar corners" },
      { id: "pill", title: "Pill", description: "Fully rounded, friendly" },
      { id: "sharp", title: "Sharp", description: "Square corners, precise" },
    ],
  },
  {
    id: "components",
    title: "Which components are you reaching for first?",
    multiSelect: true,
    options: [
      { id: "input", title: "InputMessage", description: "Chat-style composer with attachments" },
      { id: "thinking", title: "ThinkingSteps", description: "Streamed reasoning steps" },
      { id: "ask", title: "AskUserQuestions", description: "Stepped question flows" },
      { id: "tabs", title: "Tabs", description: "Quiet segmented tabs" },
      { id: "nav", title: "NavMenu", description: "Sidebar navigation" },
    ],
    nextLabel: "Continue",
  },
  {
    id: "drew",
    title: "What drew you to Fluid Functionalism?",
    options: [
      { id: "motion", title: "Motion", description: "Springs that feel alive" },
      { id: "craft", title: "Craft", description: "Pixel-level polish" },
      { id: "tokens", title: "Tokens", description: "Shape and elevation systems" },
    ],
    allowOther: true,
    otherPlaceholder: "Something else?",
  },
  {
    id: "frameworks",
    title: "Where will you ship these components?",
    multiSelect: true,
    options: [
      { id: "next", title: "Next.js", description: "App Router projects" },
      { id: "remix", title: "Remix", description: "Full-stack apps" },
      { id: "vite", title: "Vite + React", description: "SPAs and dashboards" },
      { id: "astro", title: "Astro", description: "Content-first sites" },
    ],
  },
  {
    id: "themes",
    title: "Which theme mode do you support?",
    options: [
      { id: "light", title: "Light only" },
      { id: "dark", title: "Dark only" },
      { id: "system", title: "System-aware" },
      { id: "toggle", title: "User toggle" },
    ],
  },
  {
    id: "missing",
    title: "What's missing from the registry today?",
    multiSelect: true,
    options: [
      { id: "data", title: "Data table", description: "Sortable, filterable rows" },
      { id: "calendar", title: "Calendar", description: "Date picker and range" },
      { id: "command", title: "Command menu", description: "Fast keyboard launcher" },
    ],
    allowOther: true,
    otherPlaceholder: "Tell us what to build next…",
    nextLabel: "Send feedback",
  },
  {
    id: "recommend",
    title: "Would you recommend Fluid Functionalism to a teammate?",
    skippable: false,
    options: [
      { id: "yes", title: "Yes", description: "Already have" },
      { id: "soon", title: "Soon", description: "Once it covers more ground" },
      { id: "unsure", title: "Not sure yet", description: "Still evaluating" },
    ],
  },
];

function AskUserQuestionsPreview() {
  // self-end overrides the BentoCard's `items-center` so the AskUserQuestions
  // card sits flush with the bottom of the preview area — its content height
  // changes per question (taller multi-select vs short single-select), so
  // anchoring the bottom keeps the footer button + chip column in the same
  // spot instead of drifting up and down as the user navigates.
  return (
    <div className="w-full max-w-[420px] self-end">
      <AskUserQuestions questions={askUserExampleQuestions} />
    </div>
  );
}

function ThinkingStepsPreview() {
  return (
    <div className="w-full max-w-[380px]">
      <ThinkingSteps defaultOpen>
        <ThinkingStepsHeader>Research Agent</ThinkingStepsHeader>
        <ThinkingStepsContent>
          <ThinkingStep status="complete" icon="search" label="Searching profiles">
            <ThinkingStepSources>
              <ThinkingStepSource>x.com</ThinkingStepSource>
              <ThinkingStepSource>github.com</ThinkingStepSource>
            </ThinkingStepSources>
          </ThinkingStep>
          <ThinkingStep status="complete" icon="globe" label="Reading portfolio">
            <ThinkingStepDetails
              summary="Explored 4 pages"
              details={[
                "Read about.html",
                "Read projects.html",
                "Read resume.pdf",
                "Read contact.html",
              ]}
            />
          </ThinkingStep>
          <ThinkingStep status="complete" icon="search" label="Searching recent work">
            <ThinkingStepSources>
              <ThinkingStepSource>figma.com</ThinkingStepSource>
              <ThinkingStepSource>behance.net</ThinkingStepSource>
            </ThinkingStepSources>
          </ThinkingStep>
          <ThinkingStep status="active" icon="brain" label="Analyzing results"
            description="Compiling findings into a summary." isLast />
        </ThinkingStepsContent>
      </ThinkingSteps>
    </div>
  );
}

function TooltipPreview() {
  return (
    <div className="relative z-10">
      <Tooltip content={TOOLTIP_COPY.content}>
        <Button variant="secondary" size="sm">{TOOLTIP_COPY.trigger}</Button>
      </Tooltip>
    </div>
  );
}

function ColorPickerPreview() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  // The site's accent, live: the picker shows it, its swatches are the
  // presets, and any color picked here becomes the accent everywhere, as
  // the right panel's Accent row does.
  const accent = useAccent();
  // `relative` is load-bearing: the FormatDropdown (HEX/RGB/HSL/OKLCH) portals
  // INTO this wrapper and uses absolute positioning computed against the
  // wrapper's bounding rect. Without `relative`, the menu's absolute coords
  // resolve against the next positioned ancestor (the BentoCard's `.relative`
  // outer wrapper), so the dropdown lands far to the left of the picker.
  return (
    <div ref={setContainer} className="relative w-full max-w-[280px]">
      <ColorPickerPortalContainer value={container}>
        <ColorPicker
          value={accent.hex}
          onValueChange={(_, parsed) => accent.setColor(accentHexOf(parsed))}
          swatches={accentSwatches(accent.dark)}
        />
      </ColorPickerPortalContainer>
    </div>
  );
}

function ChatMessagePreview() {
  return (
    <div className="flex w-full max-w-[300px] flex-col gap-1">
      {/* Already sent: initial={false} skips their entrance. */}
      <AnimatePresence initial={false}>
        <ChatMessage key="q" from="user" size="compact">
          Why is every other input box so stiff?
        </ChatMessage>
        <ChatMessage key="a" from="assistant" size="compact">
          Because nothing about them moves with you.
        </ChatMessage>
      </AnimatePresence>
    </div>
  );
}

function SidebarPreview() {
  const icons = useIcons();
  const SearchIcon = useIcon("search");
  // One card, two ways to spend its width: beside the main region on a
  // desktop, and rail-only on a phone, where 12rem of rail would leave the
  // main region an 83px sliver that shows nothing.
  const narrow = useNarrowFrame();
  // The app frame rounds with the Radius setting, like the site's cards.
  const shape = useShape();
  return (
    <div className={cn("flex h-[460px] w-full max-w-[620px] overflow-hidden border border-border bg-background", shape.container)}>
      {/* A whole app shell in miniature — workspace row, a thread list with
          the status-dot treatment, a user row, and the main region beside it.
          collapsible="none" keeps it static: it never becomes the
          full-viewport drawer on phones. */}
      <SidebarProvider
        className="h-full min-h-0"
        persist={false}
        shortcut={null}
        width={narrow ? "100%" : "14rem"}
      >
        <Sidebar collapsible="none" variant="inset" className="h-full">
          <SidebarHeader>
            <SidebarMenu size="compact" aria-label="Workspace">
              <SidebarMenuItem>
                <SidebarMenuButton>
                  <span
                    className="flex size-5 shrink-0 items-center justify-center rounded-[min(6px,var(--shape-input-radius,6px))] bg-foreground text-[10px] text-background"
                    style={{ fontVariationSettings: fontWeights.semibold }}
                  >
                    A
                  </span>
                  <span
                    className="min-w-0 truncate text-foreground"
                    style={{ fontVariationSettings: fontWeights.semibold }}
                  >
                    Acme Inc
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>

            {/* Search and New read as one block — no gap between them — and
                each shortcut is revealed by its own row rather than sitting
                there at rest. Pinned compact so SidebarInput takes its height
                and type from the ladder, the same step the rows use, instead
                of being hand-sized to match them. */}
            <SizeProvider size="compact">
              <div className="flex flex-col">
                <div className="group/search relative">
                  <SearchIcon
                    size={14}
                    strokeWidth={1.5}
                    className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <SidebarInput
                    placeholder="Search"
                    aria-label="Search threads"
                    className="pl-8 pr-11"
                  />
                  <KeyCaps
                    keys="⌘K"
                    className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-80 group-hover/search:opacity-100 group-focus-within/search:opacity-100"
                  />
                </div>

                <SidebarMenu size="compact" aria-label="Create">
                  <SidebarMenuItem>
                    <SidebarMenuButton icon={icons.plus}>
                      New thread
                      <span className="ml-auto inline-flex opacity-0 transition-opacity duration-80 group-hover/menu-item:opacity-100 group-focus-within/menu-item:opacity-100">
                        <KeyCaps keys="⌘N" />
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </div>
            </SizeProvider>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Threads</SidebarGroupLabel>
              <SidebarMenu size="compact">
                {/* Skips index 1: it shares a prefix with index 0 and the two
                    truncate to the same string in a 12rem rail. */}
                {[SIDEBAR_THREADS[0], SIDEBAR_THREADS[2], SIDEBAR_THREADS[3], SIDEBAR_THREADS[4]].map((thread) => (
                  <SidebarMenuItem key={thread.label}>
                    <SidebarMenuButton status={thread.status}>
                      {thread.label}
                    </SidebarMenuButton>
                    {thread.badge && <SidebarMenuBadge>{thread.badge}</SidebarMenuBadge>}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>

          </SidebarContent>

          <SidebarFooter>
            <SidebarMenu size="compact" aria-label="User">
              <SidebarMenuItem>
                <SidebarMenuButton>
                  <Image
                    src="/micka.png"
                    alt=""
                    width={20}
                    height={20}
                    className="size-5 shrink-0 rounded-full outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
                  />
                  <span className="min-w-0 truncate text-foreground">Micka Touillaud</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        {/* Blank on purpose — skeleton furniture competed with the rail. */}
        {!narrow && <SidebarInset className="min-h-0" />}
      </SidebarProvider>
    </div>
  );
}

// A canvas toolbar: history, one tool at a time, then inserts. Every icon
// comes from the site's icon set.
function ToolbarPreview() {
  const icons = useIcons();
  const [tool, setTool] = useState("rectangle");
  const Undo = icons["rotate-ccw"];
  const Rect = icons.square;
  const Ellipse = icons.circle;
  const Draw = icons.pencil;
  const Img = icons.image;
  const LinkIcon = icons.link;
  return (
    <Toolbar aria-label="Canvas">
      <ToolbarButton label="Undo" shortcut="⌘Z"><Undo /></ToolbarButton>
      <ToolbarSeparator />
      <ToolbarGroup type="single" value={tool} onValueChange={(v) => v && setTool(v)} aria-label="Tool">
        <ToolbarToggle value="rectangle" label="Rectangle" shortcut="R"><Rect /></ToolbarToggle>
        <ToolbarToggle value="ellipse" label="Ellipse" shortcut="O"><Ellipse /></ToolbarToggle>
        <ToolbarToggle value="draw" label="Draw" shortcut="P"><Draw /></ToolbarToggle>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarButton label="Insert image"><Img /></ToolbarButton>
      <ToolbarButton label="Add link" shortcut="⌘K"><LinkIcon /></ToolbarButton>
      <ToolbarSeparator />
      <ToolbarButton>Share</ToolbarButton>
    </Toolbar>
  );
}

const KBD_SHORTCUTS: { label: string; keys: string }[] = [
  { label: "Search", keys: "mod+k" },
  { label: "New page", keys: "mod+n" },
  { label: "Toggle sidebar", keys: "mod+b" },
  { label: "Command palette", keys: "mod+shift+p" },
  { label: "Next tab", keys: "ctrl+tab" },
  { label: "Move line up", keys: "alt+↑" },
];

// A shortcuts sheet in 2 columns, drawn for the reader's platform.
function KbdPreview() {
  return (
    <div className="grid w-full max-w-[520px] grid-cols-1 gap-x-10 gap-y-3 sm:grid-cols-2">
      {KBD_SHORTCUTS.map((s) => (
        <div key={s.label} className="flex items-center justify-between gap-4">
          <span className="text-[13px] text-muted-foreground">{s.label}</span>
          <KbdGroup keys={s.keys} />
        </div>
      ))}
    </div>
  );
}

// The scrub label: drag "Duration" sideways to change the value.
function NumberFieldPreview() {
  return (
    <div className="w-full max-w-44">
      <NumberField defaultValue={200} min={0} max={1000} step={10} format={{ style: "unit", unit: "millisecond" }}>
        <NumberFieldScrubArea>Duration</NumberFieldScrubArea>
        <NumberFieldGroup />
      </NumberField>
    </div>
  );
}

const AUTOCOMPLETE_ITEMS = COMBOBOX_COMPONENTS.map((c) => c.label);

function AutocompletePreview() {
  const icons = useIcons();
  return (
    <div className="w-full max-w-[280px]">
      <Autocomplete items={AUTOCOMPLETE_ITEMS}>
        <AutocompleteInput placeholder="Find a component…" aria-label="Component" icon={icons.search} />
        <AutocompleteContent>
          <AutocompleteList />
          <AutocompleteEmpty>No component matches.</AutocompleteEmpty>
        </AutocompleteContent>
      </Autocomplete>
    </div>
  );
}

// The bar a player lives in at the corner of an app. Its cover and title
// open the card, and the queue plays through.
function MusicPlayerPreview() {
  return <MusicPlayer tracks={DEMO_TRACKS} defaultView="mini" />;
}

export const previewMap: Record<string, React.FC> = {
  "music-player": MusicPlayerPreview,
  autocomplete: AutocompletePreview,
  kbd: KbdPreview,
  "number-field": NumberFieldPreview,
  toolbar: ToolbarPreview,
  banner: BannerPreview,
  "input-message": InputMessagePreview,
  "chat-message": ChatMessagePreview,
  sidebar: SidebarPreview,
  card: CardPreview,
  accordion: AccordionPreview,
  "ask-user-questions": AskUserQuestionsPreview,
  badge: BadgePreview,
  breadcrumb: BreadcrumbPreview,
  "carousel-dots": CarouselDotsPreview,
  button: ButtonPreview,
  calendar: CalendarPreview,
  "checkbox-group": CheckboxPreview,
  "color-picker": ColorPickerPreview,
  combobox: ComboboxPreview,
  "command-menu": CommandMenuPreview,
  "date-picker": DatePickerPreview,
  dialog: DialogPreview,
  dropdown: DropdownPreview,
  "input-copy": InputCopyPreview,
  "input-group": InputGroupPreview,
  "radio-group": RadioGroupPreview,
  select: SelectPreview,
  slider: SliderPreview,
  switch: SwitchPreview,
  table: TablePreview,
  "table-of-contents": TableOfContentsPreview,
  "data-table": DataTablePreview,
  "tabs": TabsPreview,
  "thinking-indicator": ThinkingIndicatorPreview,
  "thinking-steps": ThinkingStepsPreview,
  tooltip: TooltipPreview,
};
