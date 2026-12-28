"use client";

import {
  Fragment,
  cloneElement,
  createContext,
  forwardRef,
  memo,
  useContext,
  useEffect,
  useCallback,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  startTransition,
  type ComponentProps,
  type CSSProperties,
  type HTMLAttributes,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type TouchEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import {
  flexRender,
  functionalUpdate,
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type ColumnSizingState,
  type Row,
  type RowData,
  type Table as TanStackTable,
  type TableOptions,
} from "@tanstack/react-table";
import { createPortal, flushSync } from "react-dom";
import {
  AnimatePresence,
  PresenceContext,
  animate,
  motion,
  Reorder,
  usePresence,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { spring } from "@/lib/springs";
import { useIcons, type IconComponent } from "@/lib/icon-context";
import { SizeProvider, typeClass, useSize, type SizeVariant } from "@/lib/size-context";
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  TABLE_HIGHLIGHT_EVENT,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownContent,
  DropdownEmpty,
  DropdownSearch,
  DropdownLabel,
  DropdownSeparator,
  DropdownMenu,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { MenuItem } from "@/components/ui/menu-item";
import { useFluidHover, useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";
import { FluidHoverHighlight } from "@/components/ui/fluid-hover-highlight";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Tooltip, TooltipGroup } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import {
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { DatePicker, formatDateLabel } from "@/components/ui/date-picker";
import {
  CommandMenu,
  CommandMenuDialog,
  CommandMenuEmpty,
  CommandMenuFooter,
  CommandMenuInput,
  CommandMenuList,
  CommandMenuShortcut,
  useIsMac,
  type CommandMenuItemData,
} from "@/components/ui/command-menu";
import { Elevated } from "@/lib/elevated";
import { badgeColors, type BadgeColor } from "@/components/ui/badge";

// ---------------------------------------------------------------------------
// DataTable is TanStack Table drawn with the library's Table: the same fluid
// hover row highlight, plus sorting, search, column visibility, row
// selection and pagination. TanStack owns the state; these parts only read
// and set it, so any part can be left out or swapped for your own.
//
//   const table = useDataTable({ data, columns });
//   <DataTableSearch table={table} column="email" />
//   <DataTable table={table} />
//   <DataTablePagination table={table} />
// ---------------------------------------------------------------------------

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the augmentation must repeat TanStack's type parameters
  interface ColumnMeta<TData extends RowData, TValue> {
    /** The column's name in the Columns menu. Defaults to a string `header`,
     *  then the column id. */
    label?: string;
    /** Classes for the column's header and body cells, e.g. a width. */
    className?: string;
    /** How the column's text fits its width: `1` cuts it to one line with an
     *  ellipsis, `2` stops it after two, `"wrap"` lets it run. Give the
     *  column room with `className: "w-full"`; omitted, the text stays on
     *  one line (cut short when the table resizes). */
    lines?: 1 | 2 | "wrap";
    /** An icon before the header's title. DataTable draws it for a string
     *  `header`; DataTableColumnHeader draws it inside its sort button. */
    icon?: IconComponent;
    /** How DataTableFilters filters the column: `"text"` (contains),
     *  `"number"` (a min and a max), `"date"` (a range of days), options
     *  (pick any of them), or `false` to leave it out. Omitted, it follows
     *  the column's editor, then its values (numbers, ISO days, a few
     *  repeated strings, or text). */
    filter?: DataTableFilterKind | false;
    /** A row's menu items, opened from its ⋯ and by right-clicking the row
     *  (rowActionsColumn sets it). */
    rowMenu?: (row: Row<TData>) => ReactNode;
    /** Makes the column's cells editable when DataTable has `onCellEdit`:
     *  `"text"` a text field, `"number"` a field with a list of `options`
     *  that also takes any number typed, `"date"` a date picker, `"tags"` a
     *  chips field over `options` (`creatable` adds what's typed),
     *  `"select"` one of `options` from a menu. The editor draws the cell in
     *  place of the column's `cell`, except a select: its trigger shows the
     *  column's own cell (a badge stays a badge). */
    editor?: DataTableEditor;
  }
}

type DataTableEditor =
  | "text"
  | "number"
  | "date"
  | "tags"
  | {
      type: "text";
      placeholder?: string;
      /** Shows the value as a link at rest: a click on the text follows
       *  it, a click beside it edits (F2 from the focused link too).
       *  `true` links the value itself (https:// added when it has no
       *  scheme); a function builds the address. */
      link?: boolean | ((value: string) => string);
    }
  | { type: "number"; options?: readonly number[]; placeholder?: string }
  | { type: "date"; placeholder?: string }
  | { type: "tags"; options?: readonly string[]; creatable?: boolean; placeholder?: string }
  | { type: "select"; options: readonly DataTableSelectOption[] };

/** A select editor's option: a value, or a value with a Badge color that
 *  the menu shows as the option's dot (match the cell's badge). */
type DataTableSelectOption = string | { value: string; label?: string; color?: BadgeColor };

/** A text filter's condition, in the order its menu lists them. */
const TEXT_OPS = [
  "is",
  "is not",
  "contains",
  "does not contain",
  "starts with",
  "ends with",
  "is empty",
  "is not empty",
] as const;
type DataTableTextOp = (typeof TEXT_OPS)[number];

/** The search's text, on every column (a string) or on one. */
type DataTableSearchValue = string | { column: string; query: string };

/** The global filter's test, which DataTableSearch sets: the text, without
 *  case, in any column, or in the one column it names. */
function dataTableSearchFn<TData>(row: Row<TData>, columnId: string, search: DataTableSearchValue) {
  const query = (typeof search === "string" ? search : search?.query ?? "").trim().toLowerCase();
  if (!query) return true;
  if (typeof search === "object" && search.column !== columnId) return false;
  const value = row.getValue(columnId);
  const text = Array.isArray(value) ? value.join(" ") : String(value ?? "");
  return text.toLowerCase().includes(query);
}

/** How a column filters (see `meta.filter`). */
type DataTableFilterKind =
  | "text"
  | "number"
  | "date"
  | { type: "options"; options: readonly DataTableSelectOption[] };

/** A column's filter value, as DataTableFilters sets it. A plain string
 *  (DataTableSearch on one column) means "contains". */
type DataTableFilterValue =
  | string
  | {
      kind: "text";
      query: string;
      /** How the text matches. @default "contains" */
      op?: DataTableTextOp;
    }
  | {
      kind: "options";
      values: string[];
      /** Rows with any of the values, or with none of them. @default "is" */
      op?: "is" | "is not";
    }
  | { kind: "number"; min?: number; max?: number }
  | {
      kind: "date";
      /** Between `from` and `to` (both days included), before `to`, or
       *  after `from`. @default "between" */
      op?: "between" | "before" | "after";
      from?: string;
      to?: string;
    };

/** One edit, as DataTable's `onCellEdit` receives it. Write `value` into
 *  your data: the table shows what your data holds. */
interface DataTableCellEdit<TData> {
  row: Row<TData>;
  columnId: string;
  /** A string for text, a number (or null when emptied) for number, a Date
   *  (an ISO "YYYY-MM-DD" when the cell held a string) or null for date,
   *  a string[] for tags. */
  value: unknown;
}

// ── useDataTable ─────────────────────────────────────────

// TanStack hands back one table object for the table's whole life and
// mutates it, so a memoized part would never see a sort or a page turn.
// Every part that reads it opts out of the React Compiler ("use no memo").

type UseDataTableOptions<TData> = Omit<TableOptions<TData>, "getCoreRowModel"> & {
  /** Rows per page. @default 10 */
  pageSize?: number;
  /** Starts with the filter chips row tucked away while filters are set
   *  (the DataTableFilters button shows it): for a table that opens on a
   *  saved view, where the view's name says what is filtered. @default false */
  filtersHidden?: boolean;
  /** The reader showed or hid the chips row with the DataTableFilters
   *  button: keep it with their preferences (a cookie, storage, your
   *  database) and hand it back as `filtersHidden` next time. Not called
   *  when the row comes back on its own, for a filter just added, nor
   *  for `table.setFiltersHidden` called from code. */
  onFiltersHiddenChange?: (hidden: boolean) => void;
};

/** A column definition's id, as TanStack derives it: its `id`, else its
 *  accessorKey (dots become underscores), else a string `header`. */
function defId<TData>(def: ColumnDef<TData, unknown>): string | undefined {
  if (def.id !== undefined) return def.id;
  if ("accessorKey" in def && def.accessorKey != null) return String(def.accessorKey).replace(/\./g, "_");
  return typeof def.header === "string" ? def.header : undefined;
}

// The ready-made columns that hold controls, not data: the row handle and
// the selection boxes lead (in that order), the row menu closes.
const LEADING_COLUMNS = ["drag", "select"];
const UTILITY_COLUMNS = new Set([...LEADING_COLUMNS, "actions"]);

/** The definitions that become columns, through any column groups. */
function leafDefs<TData>(defs: ColumnDef<TData, unknown>[]): ColumnDef<TData, unknown>[] {
  return defs.flatMap((def) => ("columns" in def && def.columns ? leafDefs(def.columns) : [def]));
}

function defaultPinning<TData>(columns: ColumnDef<TData, unknown>[]) {
  const ids = leafDefs(columns).map(defId);
  const first = ids.find((id) => id !== undefined && !UTILITY_COLUMNS.has(id));
  return {
    left: [...LEADING_COLUMNS.filter((id) => ids.includes(id)), ...(first ? [first] : [])],
    right: ids.includes("actions") ? ["actions"] : [],
  };
}

/** useReactTable with the row models every part here reads: sorted,
 *  filtered and paginated. Anything TanStack accepts still goes through. */
function useDataTable<TData>({
  pageSize = 10,
  filtersHidden: startFiltersHidden = false,
  onFiltersHiddenChange,
  initialState,
  ...options
}: UseDataTableOptions<TData>) {
  "use no memo";
  // eslint-disable-next-line react-hooks/incompatible-library -- handled below and by "use no memo" in each part
  const table = useReactTable<TData>({
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    // Sub-rows (getSubRows): an open row shows its children under it, on
    // its own page (a page holds its parents, however many children they
    // open), and a search that matches a child keeps its parent.
    getExpandedRowModel: getExpandedRowModel(),
    paginateExpandedRows: false,
    filterFromLeafRows: true,
    // Every column sorts ascending first, numbers included (TanStack's own
    // default starts numbers descending), so a header click is predictable.
    sortDescFirst: false,
    // Widths follow the pointer while a resize handle is dragged.
    columnResizeMode: "onChange",
    // The search reads every column with an accessor. TanStack's own rule
    // goes by the first row's value (a string or a number), which leaves
    // out tags, dates, and any column whose first row is empty.
    getColumnCanGlobalFilter: () => true,
    // The page holds through a data change. TanStack's default returns to
    // the first page whenever `data` is a new array, which an edited cell,
    // a moved row, a delete or an undo each are: on page 2, any of them
    // threw you back to page 1. A new search, filter or sort still starts
    // from the first page, and a page past the end steps back (both below).
    autoResetPageIndex: false,
    ...options,
    // A dragged column stops at MIN_COLUMN_WIDTH (TanStack's own floor is
    // 20px, a header cut to one letter). Only the column being dragged:
    // measured widths and a reader's saved ones pass as they are.
    onColumnSizingChange: (updater) => {
      const clamp = (old: ColumnSizingState) => {
        const next = functionalUpdate(updater, old);
        const id = table.getState().columnSizingInfo.isResizingColumn;
        if (!id || next[id] === undefined || old[id] === undefined) return next;
        if (next[id] >= MIN_COLUMN_WIDTH || next[id] >= old[id]) return next;
        return { ...next, [id]: Math.min(old[id], MIN_COLUMN_WIDTH) };
      };
      if (options.onColumnSizingChange) options.onColumnSizingChange(clamp);
      else table.setState((state) => ({ ...state, columnSizing: clamp(state.columnSizing) }));
    },
    // Every column filters the way DataTableFilters sets it, unless it
    // brings its own filterFn; DataTableSearch has the global filter.
    // A column shown after the widths were read (from the Columns menu)
    // takes this default: TanStack's 150px plus 16, so a short header and
    // its sort arrow have room.
    defaultColumn: { filterFn: dataTableFilterFn, size: ADDED_COLUMN_WIDTH, ...options.defaultColumn },
    globalFilterFn: options.globalFilterFn ?? dataTableSearchFn,
    initialState: {
      // A wide table keeps its edges in view: the boxes and the first data
      // column on the left, the row menus on the right. They only stick
      // once the table scrolls sideways. Pass `columnPinning` to choose
      // others, or `enableColumnPinning: false` for none.
      columnPinning:
        options.enableColumnPinning === false ? { left: [], right: [] } : defaultPinning(options.columns),
      ...initialState,
      pagination: { pageIndex: 0, pageSize, ...initialState?.pagination },
    },
  });
  const state = table.getState();
  const ownPaging = options.autoResetPageIndex === undefined && !options.manualPagination;
  const resultKey = JSON.stringify([state.columnFilters, state.globalFilter ?? "", state.sorting]);
  const lastResultKey = useRef(resultKey);
  const { pageIndex } = state.pagination;
  useLayoutEffect(() => {
    if (!ownPaging) return;
    // What the rows are (a search, a filter) or their order (a sort)
    // changed: back to the first page.
    if (lastResultKey.current !== resultKey) {
      lastResultKey.current = resultKey;
      if (pageIndex !== 0) table.setPageIndex(0);
      return;
    }
    // Fewer rows than before (a delete on the last page): the last page
    // that still has rows.
    const last = Math.max(0, table.getPageCount() - 1);
    if (pageIndex > last) table.setPageIndex(last);
  });
  // A saved column order names every column there was when it was made.
  // One that came later (the row handles or the boxes turned on, a column
  // added) would follow TanStack's rule and land after all of them: the
  // handles at the far end, where they don't show. The control columns
  // hold their ends whatever the saved order says, and a new data column
  // goes before the row menus.
  const savedOrder = state.columnOrder;
  const leafIds = table.getAllLeafColumns().map((c) => c.id).join();
  useLayoutEffect(() => {
    if (savedOrder.length === 0) return;
    const all = leafIds.split(",");
    const data = (id: string) => !UTILITY_COLUMNS.has(id);
    const next = [
      ...LEADING_COLUMNS.filter((id) => all.includes(id)),
      ...savedOrder.filter(data),
      ...all.filter((id) => data(id) && !savedOrder.includes(id)),
      ...(all.includes("actions") ? ["actions"] : []),
    ];
    if (next.join() !== savedOrder.join()) table.setColumnOrder(next);
  }, [table, savedOrder, leafIds]);
  // A fresh view of the same table on every state change (its methods are
  // closures, so the prototype chain serves them unchanged). A parent built
  // with the React Compiler then re-renders the parts it passes it to.
  // Per-column text fitting chosen in the Columns menu, over each column's
  // own `meta.lines`. TanStack has no slot for it, so it lives here and
  // rides on the view below.
  const [columnLines, setLines] = useState<Record<string, ColumnLines>>({});
  // DataTable installs its layout snapshot here, so a change made outside
  // it (the Columns menu, Wrap text) can be animated.
  const captureRef = useRef<() => void>(() => {});
  // DataTable installs this, so a part outside it (the search field's ↓)
  // can hand focus to the rows.
  const focusRef = useRef<() => boolean>(() => false);
  const rootRef = useRef<() => HTMLElement | null>(() => null);
  // The filter a part asked to open (a column's header menu, the Filter
  // menu): DataTableFilterChips opens that chip's editor. The count opens
  // a chip that's already there again.
  const [filterRequest, setFilterRequest] = useState<{ id: string; n: number; met?: boolean } | null>(null);
  // Asked for once: when the filter goes (removed, or a saved view without
  // it opened), the request goes with it, so the filter coming back later
  // shows its chip closed. `met` marks a request whose filter has been in
  // the state, for a filter kept outside that lands a render after its request.
  const requestFiltered = !!filterRequest && state.columnFilters.some((f) => f.id === filterRequest.id);
  if (filterRequest && requestFiltered && !filterRequest.met) setFilterRequest({ ...filterRequest, met: true });
  if (filterRequest?.met && !requestFiltered) setFilterRequest(null);
  // How many DataTableFilterChips are mounted to show added filters.
  // State, not a ref: the headers' menus read it while rendering (their
  // Filter item), so mounting or unmounting the chips must redraw them.
  const [chipsMounted, setChipsMounted] = useState(0);
  // One function for the table's life: the chips register in an effect
  // keyed on it, which a new one per view would re-run on every change.
  const registerChips = useCallback((mounted: boolean) => setChipsMounted((n) => n + (mounted ? 1 : -1)), []);
  // One function for the table's life too: effects keyed on it (the
  // selection bar watching the table) must not re-run on every change.
  const getRootElement = useCallback(() => rootRef.current(), []);
  // The chips row tucked away by its button (DataTableFilters, which
  // toggles the row while filters are set). The filters stay on.
  const [filtersHidden, setFiltersHidden] = useState(startFiltersHidden);
  // The latest callback, read when the button is pressed: a new function
  // each render must not make a new view of the table each render.
  const hiddenChangeRef = useRef(onFiltersHiddenChange);
  useLayoutEffect(() => {
    hiddenChangeRef.current = onFiltersHiddenChange;
  });
  return useMemo(
    () =>
      Object.assign(Object.create(table) as TanStackTable<TData>, {
        columnLines,
        _registerLayout: (capture: () => void) => {
          captureRef.current = capture;
        },
        captureLayout: () => captureRef.current(),
        _registerFocus: (focus: () => boolean) => {
          focusRef.current = focus;
        },
        focusFirstRow: () => focusRef.current(),
        _registerRoot: (get: () => HTMLElement | null) => {
          rootRef.current = get;
        },
        getRootElement,
        filterRequest,
        _registerChips: registerChips,
        filtersHidden,
        // The reader's own press on the DataTableFilters button: the one
        // change that is reported. Set from code (setFiltersHidden below,
        // the row back with no filter left to tuck away), it is not theirs
        // to remember.
        _pressFiltersHidden: (hidden: boolean) => {
          setFiltersHidden(hidden);
          if (hidden) setFilterRequest(null);
          hiddenChangeRef.current?.(hidden);
        },
        setFiltersHidden: (hidden: boolean) => {
          setFiltersHidden(hidden);
          // The chip last asked to open has been seen: brought back, the
          // row shows its chips closed instead of opening that one again.
          if (hidden) setFilterRequest(null);
        },
        openFilter: (id: string) => {
          const column = table.getColumn(id);
          const kind = column ? filterOf(table, column) : null;
          if (!column || !kind) return false;
          // A filter that's already set just opens again.
          if (!table.getState().columnFilters.some((f) => f.id === id)) {
            column.setFilterValue(emptyFilter(kind.type));
            table.setPageIndex(0);
          }
          setFilterRequest((old) => ({ id, n: (old?.n ?? 0) + 1 }));
          // A filter asked for is one to look at: the row comes back.
          setFiltersHidden(false);
          return true;
        },
        canOpenFilter: () => chipsMounted > 0,
        setColumnLines: (id: string, lines: ColumnLines | undefined, animate = true) => {
          if (animate) captureRef.current();
          setLines((old) => {
            const next = { ...old };
            if (lines === undefined) delete next[id];
            else next[id] = lines;
            return next;
          });
        },
      }) as DataTableInstance<TData>,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- state is the trigger
    [table, state, columnLines, filterRequest, chipsMounted, filtersHidden]
  );
}

type ColumnLines = 1 | 2 | "wrap";

/** What useDataTable adds to TanStack's table: the Columns menu's
 *  per-column text fitting. */
interface DataTableExtras {
  columnLines: Record<string, ColumnLines>;
  /** Records the table's layout so the next change to it animates. Call it
   *  right before a change of your own (columns, wrapping, alignment). */
  captureLayout: () => void;
  /** @internal DataTable installs its layout snapshot here. */
  _registerLayout: (capture: () => void) => void;
  /** Moves focus to the first body row (or its first control). False when
   *  there is no row to focus. */
  focusFirstRow: () => boolean;
  /** @internal DataTable installs focusFirstRow here. */
  _registerFocus: (focus: () => boolean) => void;
  /** The table's outer box, once DataTable has mounted. */
  getRootElement: () => HTMLElement | null;
  /** @internal DataTable installs getRootElement here. */
  _registerRoot: (get: () => HTMLElement | null) => void;
  /** Overrides a column's `meta.lines`; `undefined` hands it back. */
  /** `animate: false` sets it without the rows gliding to their new
   *  heights: for a change that comes with other rows altogether. */
  setColumnLines: (id: string, lines: ColumnLines | undefined, animate?: boolean) => void;
  /** Adds a filter on the column (or opens the one it has), its chip's
   *  editor open. False when the column can't filter. */
  openFilter: (id: string) => boolean;
  /** Whether a DataTableFilterChips is mounted to show added filters. */
  canOpenFilter: () => boolean;
  /** The filter last asked to open, counted. */
  filterRequest: { id: string; n: number } | null;
  /** @internal DataTableFilterChips counts itself here. */
  _registerChips: (mounted: boolean) => void;
  /** Whether the chips row is tucked away while filters are set (the
   *  DataTableFilters button toggles it). The filters still apply. */
  filtersHidden: boolean;
  setFiltersHidden: (hidden: boolean) => void;
  /** @internal The DataTableFilters button: sets it and reports it. */
  _pressFiltersHidden: (hidden: boolean) => void;
}

type DataTableInstance<TData> = TanStackTable<TData> & DataTableExtras;

/** A column's text fitting: the menu's choice, else its own `meta.lines`.
 *  Parts accept a plain TanStack table too, which has no menu choices. */
function linesOf<TData>(table: TanStackTable<TData>, column: Column<TData, unknown>) {
  return (table as Partial<DataTableExtras>).columnLines?.[column.id] ?? column.columnDef.meta?.lines;
}

// ── DataTable ────────────────────────────────────────────

interface DataTableEmpty {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

interface DataTableProps<TData> {
  table: TanStackTable<TData>;
  /** Pins every row to one step of the size ladder (36px or 28px). Omitted,
   *  rows follow the surrounding SizeProvider. */
  size?: SizeVariant;
  /** What the body says with no rows. Defaults to "No results"; with
   *  column filters set, the description and action you leave out say
   *  "Remove a filter to see more." and offer Clear filter(s). */
  empty?: DataTableEmpty;
  /** Makes body rows clickable. Clicks on a control inside the row (the
   *  selection box, a row menu) don't count. The rows also become one tab
   *  stop: ↑ / ↓ and Home / End move between them, Enter or Space opens
   *  one. */
  onRowClick?: (row: Row<TData>) => void;
  /** Whether the row under the pointer takes the gliding hover fill.
   *  Unset, it follows the table: on where a row answers a click (it
   *  opens, selects, has a menu, moves, opens sub-rows, or its cells
   *  edit), off on a table that is only read, where a fill would promise
   *  a click that does nothing. The header keeps its own. */
  rowHover?: boolean;
  /** Adds a handle on each header's right edge: drag it, or focus it and
   *  press ← / →, to set the column's width. Columns start at the widths the
   *  table lays out on its own (or their `size`); the last resizable one takes the
   *  rest, and a table wider than its box scrolls sideways (following a
   *  column dragged past its edge). No column drags narrower than 64px (or
   *  its width, if it starts narrower). Double-click a
   *  handle to let its column share the free width again. */
  resizeColumns?: boolean;
  /** Lets data columns be dragged by their header to a new place, or moved
   *  with Alt + ← / → from a focused header. The selection and action
   *  columns stay where they are. */
  reorderColumns?: boolean;
  /** Where cell content sits in its row. `"auto"` puts it along the top
   *  while a visible column runs to more than one line (`lines: 2`,
   *  `"wrap"`, or wrapped from the Columns menu), centered otherwise.
   *  @default "auto" */
  cellAlign?: "auto" | "center" | "top";
  /** Shows a page of skeleton rows while the data loads (rows the size of
   *  real ones, so nothing shifts when it lands). Set it back to false with
   *  the data in place: each skeleton fades out as its cell fades in. Uses
   *  @fluid/reveal's skeleton timing: data under 160ms never shows one. */
  loading?: boolean;
  /** How many skeleton rows to show. @default the page size */
  loadingRows?: number;
  /** Fills the height of a flex column parent: the table's box takes the
   *  room left (min-h-0 flex-1), scrolls both ways, and its header row
   *  sticks to the top. For a table in a fixed-height panel, with the
   *  search above and the pagination below staying in view. */
  fill?: boolean;
  /** Turns on the editors of columns with `meta.editor`, and receives each
   *  change as it's made (a keystroke, a pick). While an editor has focus
   *  or an open popup, the rows hold their order, so a sorted column
   *  doesn't move the row from under you; they settle into place once
   *  focus leaves the table's editors. Escape only takes focus out of an
   *  editor (an open list or calendar closes first); what was typed
   *  stays. */
  onCellEdit?: (edit: DataTableCellEdit<TData>) => void;
  /** ⌘Z / Ctrl+Z while focus is in the table (a field being edited keeps
   *  its own undo). Pair with useUndoableRows. */
  onUndo?: () => void;
  /** ⇧⌘Z / Ctrl+Shift+Z / Ctrl+Y while focus is in the table. */
  onRedo?: () => void;
  /** Lets rows be dragged to a new place by the handle `rowHandleColumn()`
   *  adds, or moved with Alt + ↑ / ↓ from a focused row. Dragging a
   *  selected row carries the page's other selected rows with it. The
   *  table only reports the move: write the new order to your data
   *  (`moveRows(data, move)` does it). While a column is sorted the sort
   *  decides the order, so a drop or the keys open a dialog asking to
   *  remove it first; confirmed, a dropped row lands beside its target. */
  onRowReorder?: (move: DataTableRowMove<TData>) => void;
  className?: string;
}

/** A row move: `rows` (in their current order) go right before or after
 *  `target`, which is never one of them. */
interface DataTableRowMove<TData> {
  rows: Row<TData>[];
  target: Row<TData>;
  place: "before" | "after";
}

/** `data` with a move applied: the moved rows, kept in order, right before
 *  or after the target. Rows are matched by identity (`row.original`). */
function moveRows<TData>(data: readonly TData[], move: DataTableRowMove<TData>): TData[] {
  const moved = new Set(move.rows.map((r) => r.original));
  const rest = data.filter((item) => !moved.has(item));
  const at = rest.indexOf(move.target.original);
  if (at < 0) return [...data];
  const index = move.place === "before" ? at : at + 1;
  return [...rest.slice(0, index), ...data.filter((item) => moved.has(item)), ...rest.slice(index)];
}

/** How far the title and the toolbar step in to start where the first data
 *  column's text does: past the row handles (20px) and the boxes (28px). */
function leadingGutter<TData>(table: TanStackTable<TData>) {
  const shown = (id: string) => !!table.getAllLeafColumns().find((c) => c.id === id)?.getIsVisible();
  const handles = shown("drag");
  const boxes = shown("select");
  return handles && boxes ? "pl-12" : boxes ? "pl-7" : handles ? "pl-5" : undefined;
}

// The skeleton → data hand-over: reveal-swap's fade on spring.moderate, with
// room to finish before the cells drop their skeletons.
const SWAP_MS = 400;

// Skeleton bars vary in width like real text does; a fixed cycle keeps
// server and client renders identical.
const SKELETON_WIDTHS = [72, 56, 88, 64, 48, 80, 60];

// The library's loading fill, the sidebar's skeleton color: the hover tint
// (4% of the foreground), lighter than shadcn Skeleton's own bg-accent.
const SKELETON_FILL = "bg-hover";

// Skeleton corners follow the shape setting, as the controls they stand in
// for do: the checkbox's own radius for its square, and for text bars the
// shape's character (rounded, a full pill, or sharp's 1px).
const SKELETON_BOX_RADIUS = { rounded: "rounded-[5px]", pill: "rounded-[5px]", sharp: "rounded-none" } as const;
const SKELETON_BOX_RADIUS_COMPACT = { rounded: "rounded-[4px]", pill: "rounded-[4px]", sharp: "rounded-none" } as const;
const SKELETON_BAR_RADIUS = { rounded: "rounded-[3px]", pill: "rounded-full", sharp: "rounded-[1px]" } as const;

/** Columns whose content is text to fade in (the selection and row-menu
 *  columns hold controls with hit areas that must not be clipped). */
const textCell = (columnId: string) => !UTILITY_COLUMNS.has(columnId);

/** A cell's skeleton: the checkbox's square in the selection column, nothing
 *  for the row menu, otherwise a bar centered in the line box (a skeleton
 *  the size of the text it stands in for). */
function skeletonFor(
  columnId: string,
  row: number,
  col: number,
  shape: keyof typeof SKELETON_BAR_RADIUS,
  compact: boolean
) {
  if (columnId === "actions" || columnId === "drag") return null;
  return (
    <span key="skeleton" className="flex h-[1lh] items-center">
      {columnId === "select" ? (
        // The Checkbox's own size and corners on each step (16px / 5px,
        // 14px / 4px compact, square when sharp).
        <Skeleton
          className={cn(
            SKELETON_FILL,
            compact ? "size-[14px]" : "size-4",
            (compact ? SKELETON_BOX_RADIUS_COMPACT : SKELETON_BOX_RADIUS)[shape]
          )}
        />
      ) : (
        <Skeleton
          className={cn(SKELETON_FILL, "h-2.5", SKELETON_BAR_RADIUS[shape])}
          style={{ width: `${SKELETON_WIDTHS[(row * 3 + col) % SKELETON_WIDTHS.length]}%` }}
        />
      )}
    </span>
  );
}

// Clicks that land on a control in the row belong to that control.
const CONTROL =
  "button, a, input, select, textarea, [role=checkbox], [role=menuitem], [data-select-hit]";


// The header press fill's corners, per shape: the shape's item radius, as
// the ghost uses (literal classes, so Tailwind sees them).
const PRESS_RADIUS = {
  rounded: "after:rounded-lg",
  pill: "after:rounded-[20px]",
  sharp: "after:rounded-[1px]",
} as const;
// The same corners on a frozen header, whose fill is an element of its own.
const PRESS_RADIUS_PINNED = {
  rounded: "rounded-lg",
  pill: "rounded-[20px]",
  sharp: "rounded-[1px]",
} as const;

// A drag starts once the pointer has travelled this far, so a plain click
// on a header still sorts.
const DRAG_THRESHOLD = 4;
// Edge auto-scroll while a header is dragged: within this many px of the
// table's left or right edge (the edge fade's width), the table scrolls up
// to this many px a second, faster nearer the edge. Time-based, so a slow
// frame rate scrolls as far; one step covers at most EDGE_SCROLL_MAX_DT ms.
const EDGE_SCROLL_BAND = 48;
const EDGE_SCROLL_SPEED = 720;
const EDGE_SCROLL_MAX_DT = 50;
// Keyboard resizing moves a column this many px per arrow press.
const RESIZE_STEP = 16;
// The narrowest a column drags or steps to: room for a short header.
const MIN_COLUMN_WIDTH = 64;
/** The row-menu column: its 28px button with 4px each side, 4px less in
 *  compact (the button flush right, on the compact controls' line). */
const ACTIONS_WIDTH = 36;
const ACTIONS_COMPACT_TRIM = 4;

/** How wide a header's own content is (text or elements), leaving out the
 *  resize handle and the drop marker. */
function headerWidth(th: HTMLElement) {
  let left = Infinity;
  let right = -Infinity;
  const range = document.createRange();
  th.childNodes.forEach((node) => {
    // Layers laid over the cell (the resize handle, the menu's hidden
    // trigger, a pinned cell's fills) aren't its content.
    if (node instanceof HTMLElement) {
      if (node.hasAttribute("data-resize-handle")) return;
      const position = getComputedStyle(node).position;
      if (position === "absolute" || position === "fixed") return;
    }
    range.selectNode(node);
    const r = range.getBoundingClientRect();
    if (r.width === 0) return;
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  });
  return right > left ? right - left : 0;
}

/** The `size` a column definition sets itself (TanStack fills in 150 for
 *  the rest), looked up by id through any column groups. */
function ownSize<TData>(defs: ColumnDef<TData, unknown>[], id: string): number | undefined {
  for (const def of defs) {
    if (defId(def) === id) return def.size;
    if ("columns" in def && def.columns) {
      const found = ownSize(def.columns, id);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

// The most width a column takes for its content alone: past this, its
// text wraps or cuts short rather than crowd the columns beside it.
const NATURAL_CAP = 240;

/** The width a column gets when it is shown after the others were sized. */
const ADDED_COLUMN_WIDTH = 166;

/** What a header's menu acts on: the table, and whether its columns move. */
const HeaderMenuContext = createContext<{
  table: TanStackTable<unknown>;
  reorder: boolean;
  /** A column's menu opened or closed: its header stays pressed meanwhile. */
  onMenuOpenChange: (columnId: string, open: boolean) => void;
} | null>(null);

// The table last clicked or focused, for the page-level undo keys.
let lastUsedTable: HTMLElement | null = null;

/** Data columns (with an accessor) move; selection and action columns hold
 *  their place at the ends, and columns pinned right at theirs. A column
 *  frozen on the left moves too: the freeze belongs to the place, not the
 *  column (see setOrderKeepingFrozen), so any column can be made the first. */
const canReorder = <TData,>(column: Column<TData, unknown>) =>
  column.accessorFn !== undefined && column.getIsPinned() !== "right";

/** Every column in the order the table draws them: the left pins, the rest
 *  in their saved order, the right pins. */
function drawnOrderOf<TData>(table: TanStackTable<TData>) {
  const order = columnOrderOf(table);
  const pin = table.getState().columnPinning;
  const left = (pin.left ?? []).filter((id) => order.includes(id));
  const right = (pin.right ?? []).filter((id) => order.includes(id));
  const held = new Set([...left, ...right]);
  return [...left, ...order.filter((id) => !held.has(id)), ...right];
}

/** Sets the column order, and keeps the left freeze where it was: as many
 *  data columns frozen as before, now the first ones of the new order.
 *  A column dropped ahead of the frozen one takes its place there, as
 *  freezing "the first column" means in a spreadsheet. */
function setOrderKeepingFrozen<TData>(table: TanStackTable<TData>, order: string[]) {
  table.setColumnOrder(order);
  const pin = table.getState().columnPinning;
  const left = pin.left ?? [];
  // Looked up here, not with table.getColumn: the pin list names the
  // select and drag columns whether or not the table has them, and
  // getColumn logs an error for an id that is not there.
  const byId = new Map(table.getAllLeafColumns().map((c) => [c.id, c]));
  const isData = (id: string) => byId.get(id)?.accessorFn !== undefined;
  // Counted among the visible ones, like the places below: a frozen
  // column that is hidden would otherwise freeze one more visible column.
  const frozen = left.filter((id) => isData(id) && byId.get(id)?.getIsVisible()).length;
  if (frozen === 0) return;
  const right = new Set(pin.right ?? []);
  // Only columns that may be frozen take a frozen place.
  const first = order
    .filter((id) => isData(id) && !right.has(id) && byId.get(id)?.getIsVisible() && byId.get(id)?.getCanPin())
    .slice(0, frozen);
  // Hidden frozen columns keep their pin for when they are shown again.
  const hidden = left.filter((id) => isData(id) && !byId.get(id)?.getIsVisible());
  const next = [...left.filter((id) => !isData(id)), ...first, ...hidden];
  if (next.join() !== left.join()) table.setColumnPinning((old) => ({ ...old, left: next }));
}

/** Moves `id` before or after `refId` among the reorderable columns, leaving
 *  every other column in its slot. */
function moveColumn<TData>(
  table: TanStackTable<TData>,
  id: string,
  refId: string,
  place: "before" | "after"
) {
  if (id === refId) return;
  const all = table.getAllLeafColumns();
  const order = drawnOrderOf(table);
  const movable = new Set(all.filter(canReorder).map((c) => c.id));
  const slots = order.filter((c) => movable.has(c) && c !== id);
  const at = slots.indexOf(refId);
  if (at === -1) return;
  slots.splice(place === "before" ? at : at + 1, 0, id);
  let next = 0;
  setOrderKeepingFrozen(table, order.map((c) => (movable.has(c) ? slots[next++] : c)));
}

function DataTable<TData>({
  table,
  size,
  empty,
  onRowClick,
  resizeColumns = false,
  reorderColumns = false,
  cellAlign = "auto",
  fill = false,
  loading = false,
  loadingRows,
  onCellEdit,
  onUndo,
  onRedo,
  onRowReorder,
  rowHover,
  className,
}: DataTableProps<TData>) {
  "use no memo";
  // While a cell is being edited the rows hold the order they had when the
  // editing began (each one read fresh, so edits still show); the sort,
  // search and paging catch up once focus leaves the editors.
  const [heldOrder, setHeldOrder] = useState<string[] | null>(null);
  const liveRows = table.getRowModel().rows;
  const rows = heldOrder
    ? heldOrder.flatMap((id) => {
        const row = table.getCoreRowModel().rowsById[id];
        return row ? [row] : [];
      })
    : liveRows;
  // A long page mounts in steps: the rows already on screen stay, and of
  // the ones that are new (another page, other data, a first load) a
  // screenful goes in at once and the rest right after, a batch at a time,
  // each in a transition. A hundred rows mounted in one commit held the
  // page still for most of a second, nearly all of it layout. A sort, a
  // search or an edit brings no new rows, so nothing is ever held back
  // from those.
  const [mounted, setMounted] = useState<ReadonlySet<string>>(() => new Set());
  let fresh = 0;
  const drawn =
    rows.length <= ROW_BATCH ? rows : rows.filter((row) => mounted.has(row.id) || fresh++ < ROW_BATCH);
  const drawnKey = drawn.length === rows.length ? "" : drawn.map((row) => row.id).join("\n");
  useEffect(() => {
    // What is drawn now counts as mounted for the next step; once every
    // row is in, there is nothing left to step through.
    const ids = rows.length <= ROW_BATCH || loading ? null : drawn.map((row) => row.id);
    startTransition(() =>
      setMounted((old) =>
        ids === null
          ? old.size === 0
            ? old
            : new Set()
          : ids.length === old.size && ids.every((id) => old.has(id))
            ? old
            : new Set(ids)
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the drawn rows, by id
  }, [drawnKey, rows.length, loading]);
  const visible = table.getVisibleLeafColumns();
  const columnCount = visible.length;
  const filterCount = table.getState().columnFilters.length;
  // The last resizable column takes whatever width is left, so fixed
  // columns after it (a row menu) keep theirs.
  // Taller rows read best from the top line down.
  const alignTop =
    cellAlign === "top" ||
    (cellAlign === "auto" &&
      visible.some((c) => {
        const l = linesOf(table, c);
        return l === 2 || l === "wrap";
      }));
  const flexId = [...visible].reverse().find((c) => c.getCanResize())?.id;
  // What a body row's cells depend on beyond the row itself: the visible
  // columns in order and how each fits its text. Rows re-render when this,
  // their record, their selection or the columns change, and not on every
  // state change of the table (a Shift + arrow step re-rendered every cell,
  // editors and all).
  // (A header icon counts too: it widens the header, so the widths are
  // measured again.)
  const layoutKey = visible
    .map((c) => `${c.id}:${linesOf(table, c) ?? ""}:${c.columnDef.meta?.icon ? "i" : ""}`)
    .join("|");
  // An empty body holds a page's worth of rows (as many as were showing
  // before the filter emptied it), so the pagination under the table stays
  // put while a filter runs dry. With every row deleted there's nothing
  // left to filter: it holds as many as the page last showed.
  const shownRows = table.getRowModel().rows.length;
  const [lastShown, setLastShown] = useState(shownRows);
  if (shownRows > 0 && shownRows !== lastShown) setLastShown(shownRows);
  const heldRows = Math.max(
    1,
    Math.min(table.getState().pagination.pageSize, table.getPreFilteredRowModel().rows.length || lastShown)
  );

  // Loading → loaded: for one fade, the real rows keep the skeletons in
  // their cells (see the body). Tracked during render, from the previous
  // value, so the first loaded frame already has them.
  const [prevLoading, setPrevLoading] = useState(loading);
  const [swapping, setSwapping] = useState(false);
  if (prevLoading !== loading) {
    setPrevLoading(loading);
    setSwapping(!loading);
  }
  useEffect(() => {
    if (!swapping) return;
    // Not urgent: taking the faded skeletons out re-renders every row, and
    // as one blocking update it held a long page still once more.
    const id = setTimeout(() => startTransition(() => setSwapping(false)), SWAP_MS);
    return () => clearTimeout(id);
  }, [swapping]);
  const skeletonRows = loadingRows ?? table.getState().pagination.pageSize;


  // The header being dragged, and where it would land.
  const [drag, setDrag] = useState<{ id: string; refId: string; place: "before" | "after" } | null>(
    null
  );
  const headRowRef = useRef<HTMLTableRowElement>(null);
  const sizeClasses = useSize(size);
  const shape = useShape();
  // A copy of the dragged header that follows the pointer at 80%, as a
  // dragged row's copy does: the column it left, header and cells, stays
  // in place, stepped back. Its position is written straight to the
  // element, so a drag doesn't re-render the table on every move, only
  // when the landing spot changes.
  const [ghost, setGhost] = useState<{
    id: string;
    top: number;
    left: number;
    width: number;
    height: number;
    /** The column's height in view: the drop line runs down it. */
    column: number;
  } | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const columnLineRef = useRef<HTMLDivElement>(null);

  const dropTarget = (x: number, id: string) => {
    const heads = Array.from(
      headRowRef.current?.querySelectorAll<HTMLElement>("th[data-reorderable]") ?? []
    );
    const before = heads.find((th) => {
      const r = th.getBoundingClientRect();
      return x < r.left + r.width / 2;
    });
    const ref = before ?? heads[heads.length - 1];
    const refId = ref?.dataset.columnId ?? id;
    return { id, refId, place: before ? ("before" as const) : ("after" as const) };
  };

  // Layout changes animate (FLIP): a reorder, a column shown or hidden, a
  // change to how text wraps. Whatever makes the change first calls
  // `captureLayout()` (moveColumn here; the Columns menu and Wrap text via
  // useDataTable), which records each header's left edge (offsetLeft,
  // which ignores transforms), each row's top and the box's height. The
  // commit that follows plays the difference: moved headers and cells slide
  // to 0 on spring.moderate, a column that just appeared fades in, rows
  // slide to their new tops, and the box springs between heights so the
  // pagination under it glides. Nothing is measured on other renders.
  const reduceMotion = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  // The scroll box, as state too: expanding a preview (or any remount)
  // gives the table a new one, and the effects that listen to it follow.
  const [wrapEl, setWrapEl] = useState<HTMLDivElement | null>(null);
  const setWrap = useCallback((node: HTMLDivElement | null) => {
    wrapRef.current = node;
    setWrapEl(node);
  }, []);
  // The rows still to mount (see `drawn`) hold their place: a spacer under
  // the ones drawn, as tall as the rest will be at the height the drawn
  // ones average. Without it the table grew a batch at a time, and the
  // page under it, its scrollbar and the pagination jumped with each one.
  const pendingRows = rows.length - drawn.length;
  const [rowHeight, setRowHeight] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- settles: it only sets a height that differs
  useLayoutEffect(() => {
    if (pendingRows <= 0) return;
    const trs = wrapRef.current?.querySelectorAll<HTMLElement>("tbody tr[data-row-id]");
    if (!trs?.length) return;
    const first = trs[0];
    const last = trs[trs.length - 1];
    const average = (last.offsetTop + last.offsetHeight - first.offsetTop) / trs.length;
    setRowHeight((old) => (Math.abs(old - average) < 0.5 ? old : average));
    // Every commit while rows are pending, and only then: the first one
    // reads rows in columns not yet sized (wrapped, tall), the next the
    // real ones.
  });
  const snapshot = useRef<{
    lefts: Map<string, number>;
    tops: Map<string, number>;
    height: number;
    /** The row under the highlight when the layout was read. */
    lit: string | null;
    /** A column let go of after a drag: where its ghost was, so it lands
     *  from there and not from the slot it left. */
    dropped?: { id: string; left: number };
  } | null>(null);
  const captureLayout = () => {
    const wrap = wrapRef.current;
    if (!wrap || reduceMotion) return;
    const lefts = new Map<string, number>();
    wrap.querySelectorAll<HTMLElement>("thead th[data-column-id]").forEach((th) => {
      lefts.set(th.dataset.columnId!, th.offsetLeft);
    });
    const tops = new Map<string, number>();
    wrap.querySelectorAll<HTMLElement>("tbody tr[data-row-id]").forEach((tr) => {
      tops.set(tr.dataset.rowId!, tr.offsetTop);
    });
    const lit = wrap.querySelector<HTMLElement>("tbody tr.is-active[data-row-id]")?.dataset.rowId ?? null;
    snapshot.current = { lefts, tops, height: wrap.offsetHeight, lit };
  };
  // Parts outside the table (the Columns menu) reach it through the table.
  // Undo keys from the page too: a row menu, the selection bar or a toast
  // can hand focus back to the page after an action, and ⌘Z should still
  // take it back. Only the table used last answers, and only while nothing
  // else holds focus (a field keeps its own undo).
  const undoRef = useRef({ onUndo, onRedo });
  useLayoutEffect(() => {
    undoRef.current = { onUndo, onRedo };
  });
  const hasUndo = !!(onUndo || onRedo);
  useEffect(() => {
    const root = wrapEl;
    if (!hasUndo || !root) return;
    const use = (e: Event) => {
      const target = e.target as Element | null;
      // The table stays the one in use until another is: its menus, the
      // selection bar and a toast's Undo all live outside its box.
      if (target && root.contains(target)) lastUsedTable = root;
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (lastUsedTable !== root || e.defaultPrevented) return;
      if (document.activeElement && document.activeElement !== document.body) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey) return;
      const letter = e.key.toLowerCase();
      const { onUndo: undo, onRedo: redo } = undoRef.current;
      if (((letter === "z" && e.shiftKey) || (letter === "y" && e.ctrlKey && !e.metaKey)) && redo) {
        e.preventDefault();
        redo();
      } else if (letter === "z" && !e.shiftKey && undo) {
        e.preventDefault();
        undo();
      }
    };
    document.addEventListener("pointerdown", use, true);
    document.addEventListener("focusin", use, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", use, true);
      document.removeEventListener("focusin", use, true);
      document.removeEventListener("keydown", onKey);
      if (lastUsedTable === root) lastUsedTable = null;
    };
  }, [hasUndo, wrapEl]);

  // Filled, the header's hairline shows once the rows have scrolled: the
  // viewport marks the root, without a re-render on every scroll.
  useEffect(() => {
    const root = wrapRef.current;
    const viewport = root?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!fill || !root || !viewport) return;
    const mark = () => {
      root.toggleAttribute("data-scrolled", viewport.scrollTop > 0);
      // More rows under the box's bottom edge: its fade and hairline show.
      root.toggleAttribute("data-more-below", viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop > 0.5);
    };
    mark();
    viewport.addEventListener("scroll", mark, { passive: true });
    // The rows or the box changing height moves the end too.
    const observer = new ResizeObserver(mark);
    observer.observe(viewport);
    const tableNode = viewport.querySelector("table");
    if (tableNode) observer.observe(tableNode);
    return () => {
      viewport.removeEventListener("scroll", mark);
      observer.disconnect();
      root.removeAttribute("data-scrolled");
      root.removeAttribute("data-more-below");
    };
  }, [fill, wrapEl]);

  // Opening and closing sub-rows, in 120ms. The layout changes at once,
  // with the selection fill and the highlight (Table snaps them on a new
  // snapKey), and then plays from where things were: the rows below slide
  // to their new places, uncovering the rows that appear and covering the
  // rows that went (a copy of them, left where they were). The fills under
  // the rows that slide take the same offset, as `translate`, apart from
  // the transform their own animation writes: sliding the rows alone left
  // the fills, keyed by position, a row's height away from them.
  const [expandTick, setExpandTick] = useState(0);
  const expandFrom = useRef<{
    tops: Map<string, number>;
    height: number;
    /** A copy of the rows a close removes, and where they were. */
    ghost: HTMLElement | null;
  } | null>(null);
  // The copy still on the page from the last close, if its 120ms aren't up.
  const liveGhost = useRef<HTMLElement | null>(null);
  // placeFadeBands, declared further down.
  const placeBandsRef = useRef<() => void>(() => {});
  const toggleExpanded = (row: Row<TData>, open?: boolean) => {
    // A second toggle inside those 120ms: the old copy goes now, or it
    // would fade over the rows about to be uncovered in its place.
    liveGhost.current?.remove();
    liveGhost.current = null;
    const wrap = wrapRef.current;
    const tableNode = wrap?.querySelector<HTMLTableElement>("table");
    if (wrap && tableNode && !reduceMotion) {
      const tops = new Map<string, number>();
      const trs = Array.from(wrap.querySelectorAll<HTMLElement>("tbody tr[data-row-id]"));
      trs.forEach((tr) => tops.set(tr.dataset.rowId!, tr.offsetTop));
      let ghost: HTMLElement | null = null;
      const closing = row.getIsExpanded() && open !== true;
      const at = rows.findIndex((r) => r.id === row.id);
      if (closing && at !== -1) {
        // The rows under it, at any depth: what the close takes away.
        const going: HTMLElement[] = [];
        for (let i = at + 1; i < rows.length && rows[i].depth > row.depth; i++) {
          const tr = trs.find((el) => el.dataset.rowId === rows[i].id);
          if (tr) going.push(tr);
        }
        const host = tableNode.parentElement;
        if (going.length && host) {
          const copy = tableNode.cloneNode(false) as HTMLTableElement;
          copy.removeAttribute("id");
          // Out of the tab order and the accessibility tree, ids and all.
          copy.inert = true;
          copy.style.cssText = `position:absolute;left:0;top:${going[0].getBoundingClientRect().top - host.getBoundingClientRect().top}px;width:${tableNode.offsetWidth}px;table-layout:fixed;pointer-events:none;margin:0`;
          // The copy has no header row to take its columns' widths from:
          // a col per cell holds each to the width it has in the table.
          // (Widths set on the copied cells lost to the cells' own
          // classes, and the copy's columns landed out of line.)
          const cols = document.createElement("colgroup");
          Array.from(going[0].children).forEach((cell) => {
            const col = document.createElement("col");
            col.style.width = `${(cell as HTMLElement).offsetWidth}px`;
            cols.append(col);
          });
          const body = document.createElement("tbody");
          for (const tr of going) {
            const clone = tr.cloneNode(true) as HTMLElement;
            clone.classList.remove("is-active");
            clone.removeAttribute("data-row-id");
            body.append(clone);
          }
          copy.append(cols, body);
          ghost = copy;
        }
      }
      expandFrom.current = { tops, height: wrap.offsetHeight, ghost };
    }
    setExpandTick((t) => t + 1);
    row.toggleExpanded(open);
  };
  const toggleRef = useRef(toggleExpanded);
  useLayoutEffect(() => {
    toggleRef.current = toggleExpanded;
  });
  useLayoutEffect(() => {
    const from = expandFrom.current;
    const wrap = wrapRef.current;
    if (!from || !wrap) return;
    expandFrom.current = null;
    const slide = { duration: 120, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };
    let shift = 0;
    let boundary = Infinity;
    const fresh: HTMLElement[] = [];
    // Read every row first, then write: an animation started between two
    // reads makes the next read lay the table out again, once per row.
    const moved: { tr: HTMLElement; dy: number }[] = [];
    wrap.querySelectorAll<HTMLElement>("tbody tr[data-row-id]").forEach((tr) => {
      const old = from.tops.get(tr.dataset.rowId!);
      if (old === undefined) {
        fresh.push(tr);
        return;
      }
      const dy = old - tr.offsetTop;
      if (!dy) return;
      shift = dy;
      boundary = Math.min(boundary, tr.getBoundingClientRect().top);
      moved.push({ tr, dy });
    });
    const reveal = fresh.map((tr) => ({ tr, top: tr.offsetTop, height: tr.offsetHeight }));
    const fills = shift
      ? Array.from(wrap.querySelectorAll<HTMLElement>("[data-slot=selection-fill]")).filter(
          (el) => el.getBoundingClientRect().top >= boundary - 1
        )
      : [];
    for (const { tr, dy } of moved) tr.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], slide);
    // The rows that appear are uncovered by the rows sliding down off
    // them, never under them: each is cut at the sliding rows' top edge,
    // on the slide's own clock (the keyframes are placed where that edge
    // reaches the row, and the easing is the slide's). Faded in under the
    // sliding rows instead, two rows' text showed through each other.
    if (reveal.length) {
      const top = reveal[0].top;
      const last = reveal[reveal.length - 1];
      const span = last.top + last.height - top;
      for (const row of reveal) {
        const start = Math.min(1, Math.max(0, (row.top - top) / span));
        const end = Math.min(1, Math.max(start, (row.top + row.height - top) / span));
        const frames = [
          { clipPath: "inset(0 0 100% 0)", opacity: 0, offset: 0 },
          ...(start > 0 ? [{ clipPath: "inset(0 0 100% 0)", opacity: 0, offset: start }] : []),
          ...(end < 1 ? [{ clipPath: "inset(0 0 0 0)", opacity: 1, offset: end }] : []),
          { clipPath: "inset(0 0 0 0)", opacity: 1, offset: 1 },
        ];
        // On the cells: a table row takes no clip of its own.
        Array.from(row.tr.children).forEach((cell) => cell.animate(frames, slide));
      }
    }
    // The selection's fills (and their copies over the frozen columns)
    // under the rows that moved.
    for (const el of fills) el.animate([{ translate: `0 ${shift}px` }, { translate: "0 0" }], slide);
    const host = wrap.querySelector("table")?.parentElement;
    if (from.ghost && host) {
      const ghost = from.ghost;
      host.append(ghost);
      liveGhost.current = ghost;
      // Covered from the bottom up by the rows sliding over it, the same
      // way: cut at their top edge as it fades, so its text never shows
      // through theirs.
      const gone = ghost.animate(
        [
          { clipPath: "inset(0 0 0 0)", opacity: 1 },
          { clipPath: "inset(0 0 100% 0)", opacity: 0 },
        ],
        { ...slide, fill: "forwards" }
      );
      const done = () => {
        ghost.remove();
        if (liveGhost.current === ghost) liveGhost.current = null;
        // The copy kept the scroll box as tall as before the close. With
        // it gone the box is shorter, and nothing else says so (no render,
        // no resize of the table itself): what rides the scroll (the
        // frozen columns' fills) is told here, or it sat off its row.
        placeBandsRef.current();
      };
      gone.finished.then(done, done);
    }
    // A filled box's height is its parent's; a free one follows the rows,
    // so what sits under the table (the pagination) glides with them.
    const height = wrap.offsetHeight;
    if (!fill && from.height !== height) wrap.animate([{ height: `${from.height}px` }, { height: `${height}px` }], slide);
  });
  const [stableToggle] = useState(() => (row: Row<unknown>, open?: boolean) =>
    toggleRef.current(row as Row<TData>, open)
  );

  // Editors hold the row order while they have focus (see heldOrder). A
  // count, since the next editor takes focus before the last one lets go.
  // Each editor that lets go records the layout and catches the order up,
  // so its row glides to its sorted place as soon as you leave it, even
  // into another cell (which then holds the order from there).
  const holds = useRef(0);
  const editing: EditContextValue = {
    hold: () => {
      if (holds.current++ === 0) setHeldOrder(rows.map((r) => r.id));
    },
    release: () => {
      if (--holds.current > 0) {
        captureLayout();
        setHeldOrder(table.getRowModel().rows.map((r) => r.id));
        return;
      }
      holds.current = 0;
      captureLayout();
      setHeldOrder(null);
    },
    commit: (row, columnId, value) =>
      onCellEdit?.({ row: row as Row<TData>, columnId, value }),
  };

  // One context value for the table's life, reading the latest handlers,
  // so memoized rows (and their editors) don't re-render for a new object.
  const editingRef = useRef(editing);
  useLayoutEffect(() => {
    editingRef.current = editing;
  });
  const [stableEditing] = useState<EditContextValue>(() => ({
    hold: () => editingRef.current.hold(),
    release: () => editingRef.current.release(),
    commit: (row, columnId, value) => editingRef.current.commit(row, columnId, value),
  }));

  const registerLayout = (table as Partial<DataTableExtras>)._registerLayout;
  useLayoutEffect(() => {
    registerLayout?.(captureLayout);
  });
  useLayoutEffect(() => {
    const before = snapshot.current;
    const wrap = wrapRef.current;
    if (!before || !wrap) return;
    snapshot.current = null;
    wrap
      .querySelectorAll<HTMLElement>("th[data-column-id], td[data-column-id]")
      .forEach((el) => {
        const id = el.dataset.columnId!;
        // A dropped column's header lands from where its copy was let go;
        // its cells never left their slot, so they travel from there.
        const old = before.dropped?.id === id && el.tagName === "TH" ? before.dropped.left : before.lefts.get(id);
        if (old === undefined) {
          animate(el, { opacity: [0, 1] }, spring.moderate).then(() => {
            el.style.opacity = "";
          });
          return;
        }
        const th = wrap.querySelector<HTMLElement>(`thead th[data-column-id="${CSS.escape(id)}"]`);
        const dx = th ? old - th.offsetLeft : 0;
        if (!dx) return;
        // One spring for all of it: the column landing and its neighbors
        // stepping aside read as one move.
        animate(el, { x: [dx, 0] }, spring.moderate).then(() => {
          el.style.transform = "";
        });
      });
    wrap.querySelectorAll<HTMLElement>("tbody tr[data-row-id]").forEach((tr) => {
      const old = before.tops.get(tr.dataset.rowId!);
      // A row that wasn't there (a sub-row just opened) fades in where it
      // lands while the rows below slide down to make room.
      if (old === undefined) {
        animate(tr, { opacity: [0, 1] }, spring.moderate).then(() => {
          tr.style.opacity = "";
        });
        return;
      }
      const dy = old - tr.offsetTop;
      if (!dy) return;
      const slide = animate(tr, { y: [dy, 0] }, spring.moderate);
      slide.then(() => {
        tr.style.transform = "";
      });
      // The highlight travels with its row. Left to its own spring it set
      // off a frame or two after the row and on a faster one, so the fill
      // ran ahead of the content it was under. For the slide it is held on
      // the row instead, frame by frame, with an offset (`translate`, apart
      // from the transform its own animation writes), and what follows the
      // highlight (the scroll fade's hover band, the frozen columns' fill)
      // takes the same offset.
      if (tr.dataset.rowId !== before.lit) return;
      let frame = 0;
      const riders = () => {
        const fills = [...wrap.querySelectorAll<HTMLElement>("[data-slot=fluid-hover-highlight]")];
        // The rows' fill is the table's width; a header's is one cell's.
        const fill = fills.sort((a, b) => b.offsetWidth - a.offsetWidth)[0];
        return { fill, rest: [hoverFadeRef.current, pinHoverRef.current, bottomHoverRef.current, pinMarkerRef.current] };
      };
      const hold = () => {
        const { fill, rest } = riders();
        if (fill) {
          // Under a scaled ancestor a rect is in screen pixels and the
          // offset in layout ones.
          const scale = tr.offsetHeight ? tr.getBoundingClientRect().height / tr.offsetHeight || 1 : 1;
          const now = parseFloat(fill.style.translate.split(" ")[1] ?? "") || 0;
          const home = fill.getBoundingClientRect().top / scale - now;
          const offset = `0px ${tr.getBoundingClientRect().top / scale - home}px`;
          fill.style.translate = offset;
          rest.forEach((el) => el && (el.style.translate = offset));
        }
        frame = requestAnimationFrame(hold);
      };
      hold();
      slide.then(() => {
        cancelAnimationFrame(frame);
        const { fill, rest } = riders();
        [fill, ...rest].forEach((el) => el && (el.style.translate = ""));
      });
    });
    const height = wrap.offsetHeight;
    // A filled box's height is its parent's; only a free one springs.
    if (!fill && before.height && before.height !== height) {
      animate(wrap, { height: [before.height, height] }, spring.moderate).then(() => {
        wrap.style.height = "";
      });
    }
  });

  // The carried header's copy: the cell as it looks right now (its icon,
  // its sort arrow), in a one-cell table with the real one's classes.
  const ghostId = ghost?.id;
  useLayoutEffect(() => {
    const host = ghostRef.current?.querySelector<HTMLElement>("[data-column-ghost]");
    const source = wrapRef.current?.querySelector("table");
    if (ghostId === undefined || !host || !source) return;
    const head = source.querySelector<HTMLElement>(`thead th[data-column-id="${CSS.escape(ghostId)}"]`);
    const from = head?.parentElement;
    if (!head || !from) return;
    const { width, height } = head.getBoundingClientRect();
    const copy = document.createElement("table");
    copy.className = source.className;
    copy.style.cssText = `table-layout:fixed;min-width:0;width:${width}px;--table-cell-py:${getComputedStyle(from).getPropertyValue("--table-cell-py")}`;
    const part = document.createElement("thead");
    const row = from.cloneNode(false) as HTMLElement;
    row.style.height = `${height}px`;
    const cell = head.cloneNode(true) as HTMLElement;
    cell.removeAttribute("data-dragging");
    // In the flow of its own table: a frozen cell's place and hairline
    // belong to the table it left.
    cell.style.cssText += `;box-sizing:border-box;position:relative;left:auto;right:auto;width:${width}px;min-width:${width}px;max-width:${width}px;--ff-pin:0`;
    row.append(cell);
    part.append(row);
    copy.append(part);
    host.replaceChildren(copy);
  }, [ghostId]);

  // A drag's window listeners, removed if the table goes away mid-drag.
  const dragCleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => dragCleanup.current?.(), []);

  const startDrag = (e: PointerEvent<HTMLTableCellElement>, id: string) => {
    // A press in the header's menu (portalled, but bubbling here through
    // React) isn't one on the cell.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (e.button !== 0 || (e.target as Element).closest("[data-resize-handle]")) return;
    const startX = e.clientX;
    const rect = e.currentTarget.getBoundingClientRect();
    let moved = false;
    let target: ReturnType<typeof dropTarget> | null = null;
    let lastX = startX;
    let lastDx = 0;
    let frame = 0;
    const viewport = wrapRef.current?.querySelector<HTMLElement>(
      "[data-slot=scroll-area-viewport]"
    );
    const scrolledAtStart = viewport?.scrollLeft ?? 0;
    const marked: HTMLElement[] = [];
    // Places the ghost for a pointer x and finds where it would land.
    const place = (clientX: number) => {
      // The ghost stays within the table's visible box: it stops at the left
      // and right edges.
      const box = wrapRef.current?.getBoundingClientRect();
      let dx = clientX - startX;
      if (box) dx = Math.min(Math.max(dx, box.left - rect.left), box.right - rect.right);
      lastDx = dx;
      if (ghostRef.current) ghostRef.current.style.transform = `translateX(${dx}px)`;
      // The landing spot follows the pointer, not where the ghost stopped:
      // held at the left edge, a wide header's ghost never got its middle
      // past a narrower first column's, so nothing could be dropped first.
      const next = dropTarget(clientX, id);
      if (!target || next.refId !== target.refId || next.place !== target.place) setDrag(next);
      target = next;
      // The line where it would land, the column's height, as a row's
      // is the table's width.
      const line = columnLineRef.current;
      const ref = headRowRef.current?.querySelector<HTMLElement>(`th[data-column-id="${CSS.escape(next.refId)}"]`);
      if (!line) return;
      const shown = !!ref && !!box && next.refId !== id;
      line.style.display = shown ? "block" : "none";
      if (!shown) return;
      const edge = ref.getBoundingClientRect();
      const x = next.place === "before" ? edge.left : edge.right;
      // On the last pixel before the edge, where the resize line sits too,
      // and kept inside the table's box: past it the edge has scrolled away.
      line.style.left = `${Math.min(Math.max(Math.round(x) - 1, box.left), box.right - 1)}px`;
    };
    // Near an edge of a table that scrolls sideways, the table scrolls that
    // way, so a column can be carried to one that's out of view (narrow
    // screens). The closer to the edge, the faster, inside the same band the
    // edge fade uses; the landing spot is found again as columns slide by.
    let lastTime = 0;
    const edgeScroll = (now: number) => {
      frame = requestAnimationFrame(edgeScroll);
      const dt = lastTime ? Math.min(now - lastTime, EDGE_SCROLL_MAX_DT) : 16;
      lastTime = now;
      const box = wrapRef.current?.getBoundingClientRect();
      if (!viewport || !box) return;
      const fromLeft = lastX - box.left;
      const fromRight = box.right - lastX;
      const pull = (d: number) => Math.min(1, Math.max(0, (EDGE_SCROLL_BAND - d) / EDGE_SCROLL_BAND));
      const speed = (d: number) => Math.round((EDGE_SCROLL_SPEED * pull(d) * dt) / 1000);
      const step = fromLeft < EDGE_SCROLL_BAND ? -speed(fromLeft) : fromRight < EDGE_SCROLL_BAND ? speed(fromRight) : 0;
      if (!step) return;
      const before = viewport.scrollLeft;
      viewport.scrollLeft += step;
      if (viewport.scrollLeft !== before) place(lastX);
    };
    const onMove = (ev: globalThis.PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - startX) < DRAG_THRESHOLD) return;
      if (!moved) {
        moved = true;
        const wrap = wrapRef.current;
        const tableNode = wrap?.querySelector("table");
        // The column's foot: the last row, or the box's bottom where the
        // rows scroll inside it.
        const bottom =
          wrap && tableNode
            ? Math.min(wrap.getBoundingClientRect().bottom, tableNode.getBoundingClientRect().bottom)
            : rect.bottom;
        // Marked before the copy renders, as carried rows are: the column
        // steps back while its copy is out.
        tableNode?.querySelectorAll<HTMLElement>(`tbody td[data-column-id="${CSS.escape(id)}"]`).forEach((cell) => {
          cell.setAttribute("data-column-dragging", "");
          marked.push(cell);
        });
        flushSync(() =>
          setGhost({
            id,
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            column: Math.max(rect.height, bottom - rect.top),
          })
        );
        frame = requestAnimationFrame(edgeScroll);
      }
      lastX = ev.clientX;
      place(lastX);
    };
    const detach = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      marked.forEach((cell) => cell.removeAttribute("data-column-dragging"));
      dragCleanup.current = null;
    };
    const onUp = () => {
      detach();
      setDrag(null);
      setGhost(null);
      if (!moved) return;
      // The drag ends on the header, whose click would sort it.
      // Swallowed for this one gesture only: a drop outside the header
      // fires no click, so the guard comes off on the next tick.
      const swallow = (ev: Event) => ev.stopPropagation();
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      if (target) {
        captureLayout();
        // The column lands from where its ghost was let go (in the table's
        // own coordinates: the table may have scrolled under the drag),
        // not from the slot it left on the far side of the table.
        const read = snapshot.current;
        const from = read?.lefts.get(id);
        if (read && from !== undefined)
          read.dropped = { id, left: from + lastDx + ((viewport?.scrollLeft ?? 0) - scrolledAtStart) };
        moveColumn(table, target.id, target.refId, target.place);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    dragCleanup.current = detach;
  };

  const moveByKey = (e: KeyboardEvent<HTMLTableCellElement>, id: string) => {
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    const ids = visible.filter(canReorder).map((c) => c.id);
    const i = ids.indexOf(id);
    const refId = ids[e.key === "ArrowLeft" ? i - 1 : i + 1];
    if (!refId) return;
    e.preventDefault();
    captureLayout();
    moveColumn(table, id, refId, e.key === "ArrowLeft" ? "before" : "after");
  };

  // Columns start at their content's width. Each column is measured once
  // per page of rows at its widest on one line, header included, and
  // capped at NATURAL_CAP (a column's min width, or its header, can take
  // it past). Those widths fill the box; the column that takes the rest (a
  // `w-full` one, or the last resizable) gets what's left over. Short of
  // room, the columns that can shrink give it up together, none narrower
  // than its header, and past that the table scrolls sideways instead of
  // cutting a name in two. A column `size` always wins.
  // With resizeColumns the widths seed the sizing once and are yours from
  // there; without, they follow the box as it resizes.
  const sizing = table.getState().columnSizing;
  const seeded = Object.keys(sizing).length > 0;
  // The sizing was seeded by this component from a first load's skeleton
  // bars, so the rows that land size the columns again.
  const seededFromSkeleton = useRef(false);
  const restId = resizeColumns
    ? flexId
    : (visible.find((c) => /(^|\s)w-full(\s|$)/.test(c.columnDef.meta?.className ?? ""))?.id ??
      [...visible].reverse().find((c) => c.accessorFn !== undefined)?.id);
  const natural = useRef<{ id: string; width: number; floor: number; fixed: boolean }[] | null>(null);
  // Whether `natural` was read from real rows, not skeletons.
  const naturalFromRows = useRef(false);
  const [fitted, setFitted] = useState<Record<string, number> | null>(null);
  const fit = useCallback(() => {
    const cols = natural.current;
    const viewport = wrapRef.current?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!cols || !viewport) return null;
    const total = cols.reduce((sum, c) => sum + c.width, 0);
    const deficit = total - viewport.clientWidth;
    const give = cols.reduce((sum, c) => sum + (c.fixed ? 0 : c.width - c.floor), 0);
    const share = deficit > 0 && give > 0 ? Math.min(1, deficit / give) : 0;
    return Object.fromEntries(
      cols.map((c) => [c.id, Math.round(c.fixed ? c.width : c.width - (c.width - c.floor) * share)])
    );
  }, []);
  // Measured again when the rows change in number, not when they're
  // sorted, searched or edited: widths that jumped with every keystroke
  // and every sort would be worse than ones read once.
  const pageKey = `${table.options.data.length}:${table.getState().pagination.pageSize}`;
  // Rows gaining sub-rows (or losing them) widen the chevron's column: read again.
  const hasSubRows = table.getCanSomeRowsExpand();
  // The date editors' label width, read from the first row's (the one that
  // carries the sizer) and handed to the rest as --ff-date-w. Before the
  // column measuring below, so the widths it reads already hold it.
  const leadRowId = rows[0]?.id;
  const dateEditors = !!onCellEdit;
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const read = () => {
      let width = 0;
      wrap
        .querySelectorAll<HTMLElement>("tbody [data-date-lead] [data-slot=date-picker-trigger] > span")
        .forEach((label) => (width = Math.max(width, label.getBoundingClientRect().width)));
      if (width > 0) wrap.style.setProperty("--ff-date-w", `${Math.ceil(width * 100) / 100}px`);
      else wrap.style.removeProperty("--ff-date-w");
    };
    read();
    if (!dateEditors) return;
    // Once more when the fonts land: the label is wider or narrower in them.
    let live = true;
    document.fonts?.ready.then(() => live && read());
    return () => {
      live = false;
    };
  }, [dateEditors, leadRowId, layoutKey, sizeClasses.variant, loading, wrapEl]);

  // Read through a ref: useDataTable hands out a new view of the table on
  // every state change, and as a dependency it measured the columns again
  // on every sort, selection and keystroke.
  const tableRef = useRef(table);
  const captureLayoutRef = useRef(captureLayout);
  useLayoutEffect(() => {
    tableRef.current = table;
    captureLayoutRef.current = captureLayout;
  });
  useLayoutEffect(() => {
    const table = tableRef.current;
    // Seeded widths are the reader's from then on, unless they were read
    // from a first load's skeletons: the rows that land size the columns
    // for good (a name column stayed as narrow as its skeleton bar).
    // Only widths this effect itself read off skeletons are a guess:
    // sizing the reader saved (initialState or controlled columnSizing) is
    // theirs from the first render, loading or not.
    const guessed = seeded && !loading && seededFromSkeleton.current;
    if (resizeColumns && seeded && !guessed) return;
    const tableNode = wrapRef.current?.querySelector<HTMLTableElement>("table");
    const ths = headRowRef.current?.querySelectorAll<HTMLElement>("th[data-column-id]");
    // Nothing measured (no visible columns yet): setting empty widths
    // would only re-render into this same effect, forever.
    if (!tableNode || !ths?.length) return;
    // The column that carries the sub-rows' chevron (see expanderId below).
    const expanderId = table.getCanSomeRowsExpand()
      ? table.getVisibleLeafColumns().find((c) => c.accessorFn !== undefined)?.id
      : undefined;
    // Loading again (a reload, a refetch): the columns keep the widths the
    // last rows gave them, so the skeletons sit where the data will land
    // and nothing moves when it does. Only a first load, with no rows read
    // yet, sizes from the headers and the skeleton bars.
    const known = natural.current;
    // A first load's rows have just landed in columns sized from the
    // skeletons. The headers can't have known better, so they glide to
    // the widths the rows give them (see captureLayout) instead of
    // jumping there.
    if (!loading && known && !naturalFromRows.current) captureLayoutRef.current();
    const keep =
      loading &&
      naturalFromRows.current &&
      !!known &&
      known.length === ths.length &&
      Array.from(ths).every((th, i) => th.dataset.columnId === known[i].id);
    // Measured at max-content, every cell on one line, in one synchronous
    // pass that never paints.
    if (!keep) {
    naturalFromRows.current = !loading;
    const saved = tableNode.style.cssText;
    tableNode.style.cssText = "table-layout:auto;width:max-content;min-width:0";
    tableNode.setAttribute("data-measuring", "");
    natural.current = Array.from(ths).map((th) => {
      const id = th.dataset.columnId!;
      const column = table.getColumn(id);
      const css = getComputedStyle(th);
      const pad = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight);
      const head = headerWidth(th) + pad;
      let floor = Math.ceil(Math.max(head, parseFloat(css.minWidth) || 0));
      let content = th.getBoundingClientRect().width;
      // The chevron's column also fits its sub-rows' text, which a
      // collapsed row doesn't render: read from the data in the cell's own
      // font, plus the cell's padding and the chevron's 24px slot and 4px
      // gap, so opening a row never finds its children's names cut or
      // wrapped.
      if (id === expanderId) {
        const sample = tableNode.querySelector<HTMLElement>(`tbody td[data-column-id="${id}"] span.min-w-0`);
        const cellCss = sample?.closest("td") ? getComputedStyle(sample.closest("td")!) : null;
        if (sample && cellCss) {
          let widest = 0;
          let widestWord = 0;
          for (const r of table.getCoreRowModel().flatRows) {
            const value = r.getValue(id);
            if (value == null || value === "") continue;
            const text = String(value);
            if (r.depth > 0) widest = Math.max(widest, textWidth(sample, text));
            for (const word of text.split(/\s+/)) if (word) widestWord = Math.max(widestWord, textWidth(sample, word));
          }
          const chrome = parseFloat(cellCss.paddingLeft) + parseFloat(cellCss.paddingRight) + 24 + 4;
          if (widest > 0) content = Math.max(content, widest + chrome);
          // Short of room, a column gives up width down to its floor, and a
          // wrapping name would then break inside a word ("FieldDescripti /
          // on"). This one never goes narrower than its widest word, parents
          // and sub-rows alike, so names wrap between words only.
          if (widestWord > 0) floor = Math.max(floor, Math.ceil(Math.min(widestWord + chrome, NATURAL_CAP)));
        }
      }
      // A date editor's trigger can't cut its text short the way a plain
      // cell does: short of room, its column keeps the date whole instead
      // of running it into the cell's edge.
      if (tableNode.querySelector(`tbody td[data-column-id="${id}"] [data-slot=date-picker]`))
        floor = Math.max(floor, Math.ceil(Math.min(content, NATURAL_CAP)));
      const size = ownSize(table.options.columns, id);
      const own = size !== undefined || !column?.getCanResize();
      return {
        id,
        width: size !== undefined ? size : Math.ceil(own ? content : Math.max(Math.min(content, NATURAL_CAP), floor)),
        floor,
        // Pinned columns keep theirs too: scrolling, not cutting, makes room.
        fixed: own || !!column?.getIsPinned(),
      };
    });
    tableNode.removeAttribute("data-measuring");
    tableNode.style.cssText = saved;
    }
    if (resizeColumns) {
      const widths = fit();
      if (widths) {
        seededFromSkeleton.current = loading;
        table.setColumnSizing((old) => (guessed ? widths : { ...widths, ...old }));
      }
      return;
    }
    // Without resizing, the widths follow the box. The observer reports
    // the box once on observing too, before the next paint.
    const viewport = wrapRef.current?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!viewport) return;
    const apply = () => {
      const widths = fit();
      if (widths) setFitted((old) => (JSON.stringify(old) === JSON.stringify(widths) ? old : widths));
    };
    // Now, in this same commit: left to the observer's first report, the
    // new widths came a paint late, and rows that had just landed showed
    // for a frame in their skeletons' columns (wrapped text, three times
    // its height).
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(viewport);
    return () => observer.disconnect();
    // `loading` too: a first load's skeleton rows give way to real ones of
    // other widths.
  }, [resizeColumns, seeded, fit, pageKey, layoutKey, sizeClasses.variant, wrapEl, hasSubRows, loading]);
  const sized = resizeColumns ? seeded : fitted !== null;
  // The row-menu column hugs its button: 4px narrower in compact, where the
  // button sits flush right on the compact controls' center line.
  const trim = (id: string, w: number) => (id === "actions" && sizeClasses.variant === "compact" ? w - ACTIONS_COMPACT_TRIM : w);
  const actionsShown = !!table.getAllLeafColumns().find((c) => c.id === "actions")?.getIsVisible();
  const widthOf = (id: string, size: number) => {
    const w = resizeColumns ? size : fitted?.[id];
    return w === undefined ? undefined : trim(id, w);
  };
  // Pinned columns stick to their edge, each offset by the pinned columns
  // between it and the edge. Unsized (before the widths are measured),
  // nothing sticks.
  const pinWidth = (column: Column<TData, unknown>) =>
    trim(column.id, (resizeColumns ? column.getSize() : fitted?.[column.id]) ?? 0);
  // While a column drags wider, its edge stays in view: past the box's
  // right edge (or under the frozen columns there), the table scrolls with
  // it. Without this the last column grew out of sight and a drag to the
  // right looked like it did nothing.
  const resizingId = table.getState().columnSizingInfo.isResizingColumn || null;
  const resizingWidth = resizingId ? sizing[resizingId] : undefined;
  useLayoutEffect(() => {
    const headRow = headRowRef.current;
    const viewport = wrapRef.current?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!resizingId || !headRow || !viewport) return;
    const th = headRow.querySelector<HTMLElement>(`th[data-column-id="${CSS.escape(resizingId)}"]`);
    const rightIds = tableRef.current.getRightVisibleLeafColumns().map((c) => c.id);
    if (!th || rightIds.includes(resizingId)) return;
    let edge = viewport.getBoundingClientRect().right;
    for (const id of rightIds) {
      const pinned = headRow.querySelector<HTMLElement>(`th[data-column-id="${CSS.escape(id)}"]`);
      if (pinned) edge = Math.min(edge, pinned.getBoundingClientRect().left);
    }
    const over = th.getBoundingClientRect().right - edge;
    if (over > 0) viewport.scrollLeft += over;
  }, [resizingId, resizingWidth]);
  const pinsKey = sized
    ? [
        ...table.getLeftVisibleLeafColumns().map((c) => `l:${c.id}:${pinWidth(c)}`),
        ...table.getRightVisibleLeafColumns().map((c) => `r:${c.id}:${pinWidth(c)}`),
      ].join("|")
    : "";
  const pins = useMemo(() => {
    const map: Record<string, PinInfo> = {};
    if (!pinsKey) return map;
    const lefts = pinsKey.split("|").filter((p) => p.startsWith("l:")).map((p) => p.split(":"));
    const rights = pinsKey.split("|").filter((p) => p.startsWith("r:")).map((p) => p.split(":"));
    let at = 0;
    lefts.forEach(([, id, w], i) => {
      map[id] = { side: "left", offset: at, edge: i === lefts.length - 1, outer: i === 0 && visible[0]?.id === id };
      at += Number(w);
    });
    at = 0;
    [...rights].reverse().forEach(([, id, w], i) => {
      map[id] = { side: "right", offset: at, edge: i === rights.length - 1, outer: i === 0 && visible[visible.length - 1]?.id === id };
      at += Number(w);
    });
    return map;
    // visible is read for the outer column only, which pinsKey's order settles.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pinsKey settles visible
  }, [pinsKey]);
  const pinnedLeft = pinsKey.includes("l:");
  const pinnedRight = pinsKey.includes("r:");
  // How far the pinned columns reach in from each side: the scroll fade
  // sits there, at the divider, rather than on the box's outer edges.
  const pinWidths = pinsKey
    .split("|")
    .filter(Boolean)
    .reduce(
      (sum, p) => {
        const [side, , w] = p.split(":");
        return side === "l" ? { ...sum, l: sum.l + Number(w) } : { ...sum, r: sum.r + Number(w) };
      },
      { l: 0, r: 0 }
    );
  // Where the table sits in its sideways scroll, on the root, for the
  // pinned cells: edged with a hairline only while content passes under
  // them (where scroll-driven animations are missing).
  useEffect(() => {
    const root = wrapRef.current;
    const viewport = root?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!root || !viewport) return;
    const mark = () => {
      const max = viewport.scrollWidth - viewport.clientWidth;
      root.toggleAttribute("data-x-start", viewport.scrollLeft > 0.5);
      root.toggleAttribute("data-x-end", max - viewport.scrollLeft > 0.5);
      // The visible width, for what stays put while the table scrolls (the
      // empty state's message).
      root.style.setProperty("--table-view-w", `${viewport.clientWidth}px`);
    };
    mark();
    viewport.addEventListener("scroll", mark, { passive: true });
    const observer = new ResizeObserver(mark);
    observer.observe(viewport);
    const content = viewport.firstElementChild;
    if (content) observer.observe(content);
    return () => {
      viewport.removeEventListener("scroll", mark);
      observer.disconnect();
    };
    // Re-run once the widths are in, and for a new scroll box.
  }, [sized, wrapEl]);
  // The scroll fade dissolves the rows toward the frozen columns with a
  // mask, and a mask takes the selection's fill with the text: a selected
  // row faded to the page color there. Behind the rows (outside the mask),
  // each selected row gets a band over the fade's width that is the
  // selection color where the mask has taken it and nothing where it
  // hasn't: band and masked fill add up to the fill, so a selected row
  // keeps its color to the frozen edge and only its content fades. The
  // bands follow the same scroll timeline as the mask (PIN_CSS), so they
  // come in as it does; without scroll timelines there is no fade and no
  // band. Placed straight on the DOM: nothing renders for it.
  const fadeHostRef = useRef<HTMLDivElement>(null);
  // The hovered row gets the same from one band that rides the highlight:
  // Table reports the fill's box every frame it moves, and the band takes
  // its place, height and opacity (in the hover color; over a selected
  // row the two bands add up, as the two fills do).
  const hoverFadeRef = useRef<HTMLDivElement>(null);
  // And the highlight's own copy over the frozen columns (see its portal).
  const pinHoverRef = useRef<HTMLDivElement>(null);
  // The fills again over the bottom scroll fade, between the frozen
  // columns: the fade thins the rows' text into the page, and a selected
  // or hovered row's fill under it went dark with it, while the frozen
  // columns' own copies (drawn above the fade) kept theirs.
  const bottomFillHostRef = useRef<HTMLDivElement>(null);
  const bottomHoverRef = useRef<HTMLDivElement>(null);
  // The box and grip the highlight carries, over frozen leading columns
  // (whose opaque cells hide the highlight's own): this band follows the
  // highlight as the frozen columns' fill does, and the markers render
  // into its host.
  const pinMarkerRef = useRef<HTMLDivElement>(null);
  const [pinMarkerHost, setPinMarkerHost] = useState<HTMLDivElement | null>(null);
  // The selection over the frozen columns: Table draws a live copy of its
  // fills into each of these, one per frozen side (see the overlay below).
  const [mirrorLeft, setMirrorLeft] = useState<HTMLDivElement | null>(null);
  const [mirrorRight, setMirrorRight] = useState<HTMLDivElement | null>(null);
  const selectionMirrors = useMemo(() => [mirrorLeft, mirrorRight], [mirrorLeft, mirrorRight]);
  const fadeBase = useRef(0);
  // The runs the bands were last built for: a render that leaves them
  // where they were (a drag step elsewhere, a hover) rebuilds nothing.
  const bandsKey = useRef("");
  // The highlight's last frame, to place the bands again when the table
  // moves under them without the highlight moving in it (a scroll).
  const lastHoverBox = useRef<{ y: number; height: number; opacity: number } | null>(null);
  const placeHoverFade = useCallback((box: { y: number; height: number; opacity: number }) => {
    lastHoverBox.current = box;
    for (const band of [hoverFadeRef.current, pinHoverRef.current, bottomHoverRef.current, pinMarkerRef.current]) {
      if (!band) continue;
      band.style.transform = `translateY(${fadeBase.current + box.y}px)`;
      band.style.height = `${box.height}px`;
      band.style.opacity = String(box.opacity);
    }
  }, []);
  const placeFadeBands = useCallback(() => {
    const host = fadeHostRef.current;
    const wrap = wrapRef.current;
    if (!host || !wrap) return;
    // Screen distances over the scale the table is drawn at: under a
    // scaled ancestor (a zoomed preview) the rects below are scaled, the
    // styles they set are not, and the fills over the frozen columns sat
    // that much too low.
    const k = wrap.offsetWidth ? wrap.getBoundingClientRect().width / wrap.offsetWidth || 1 : 1;
    {
      // Where the table's own box starts inside the scroll box, for both
      // kinds of band (it moves when the table scrolls up and down).
      const container = wrap.querySelector("table")?.parentElement;
      const viewport = wrap.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
      // What draws over or behind the rows from outside the scroll box (the
      // fade bands, the frozen columns' fills) is placed in the table's own
      // coordinates and rides its scroll up and down (`ff-ride`): a
      // scroll-driven transform, which moves in the scroll's own frame.
      // Placed from scroll events instead, it trailed a fast scroll by a
      // frame, and the frozen columns' fills lagged behind their rows.
      const scrollTop = viewport?.scrollTop ?? 0;
      if (container) {
        const base = (container.getBoundingClientRect().top - wrap.getBoundingClientRect().top) / k + scrollTop;
        if (base !== fadeBase.current) {
          fadeBase.current = base;
          const box = lastHoverBox.current;
          if (box)
            for (const band of [hoverFadeRef.current, pinHoverRef.current, bottomHoverRef.current, pinMarkerRef.current])
              if (band) band.style.transform = `translateY(${base + box.y}px)`;
        }
      }
      if (viewport) wrap.style.setProperty("--ff-scroll-y", `${Math.max(0, viewport.scrollHeight - viewport.clientHeight)}px`);
      // Where there are no scroll timelines the riders follow the scroll
      // event (an animation, where there is one, takes over this style).
      wrap.querySelectorAll<HTMLElement>(".ff-ride").forEach((rider) => {
        rider.style.transform = `translateY(${-scrollTop}px)`;
      });
      const frame = host.parentElement;
      if (frame && viewport)
        frame.style.setProperty("--ff-fade", getComputedStyle(viewport).getPropertyValue("--scroll-fade-size").trim() || "48px");
      // How far in from the box's edges the frozen cells start (the row
      // fill overhangs the table by that much on each side).
      const box = wrap.getBoundingClientRect();
      const lefts = wrap.querySelector<HTMLElement>("thead th.ff-pin-l")?.getBoundingClientRect();
      const rights = Array.from(wrap.querySelectorAll<HTMLElement>("thead th.ff-pin-r")).pop()?.getBoundingClientRect();
      wrap.style.setProperty("--ff-inset-l", `${lefts ? Math.max(0, lefts.left - box.left) / k : 0}px`);
      wrap.style.setProperty("--ff-inset-r", `${rights ? Math.max(0, box.right - rights.right) / k : 0}px`);
      // How far the frozen columns reach in, as they are drawn. The widths
      // the columns were fitted to (the root's own --pin-l / --pin-r) fall
      // short for a frozen column that takes the room left over (`w-full`):
      // it is wider than its fitted width, and the fills over the frozen
      // columns stopped partway across it, leaving a blank stretch in a
      // selected or hovered row.
      const lastLeft = Array.from(wrap.querySelectorAll<HTMLElement>("thead th.ff-pin-l")).pop()?.getBoundingClientRect();
      const firstRight = wrap.querySelector<HTMLElement>("thead th.ff-pin-r")?.getBoundingClientRect();
      if (lastLeft) wrap.style.setProperty("--pin-l", `${Math.max(0, lastLeft.right - box.left) / k}px`);
      if (firstRight) wrap.style.setProperty("--pin-r", `${Math.max(0, box.right - firstRight.left) / k}px`);
      // The selection's copies over the frozen columns. Each sits where
      // the table's own box does when its side is at rest: the left one as
      // if the table weren't scrolled, the right one as if it were scrolled
      // to its end, so a fill's rounded end stays at the box's edge. Cut
      // off at the header's bottom, which the rows scroll under.
      // A header cell, not the thead: filled, the cells stick while the
      // thead scrolls away with the rows, and read from it the cut-off
      // rose with the scroll until the frozen columns' fills drew over the
      // header.
      const head = wrap.querySelector("thead th")?.getBoundingClientRect();
      wrap.style.setProperty("--ff-head", `${head ? Math.max(0, head.bottom - box.top) / k : 0}px`);
      if (container && viewport) {
        const at = container.getBoundingClientRect();
        const rest = viewport.scrollLeft;
        const end = rest - Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        wrap.querySelectorAll<HTMLElement>("[data-pin-mirror]").forEach((mirror) => {
          // The clipping box, not the rider between it and the mirror
          // (which is wherever the scroll has taken it).
          const clip = (mirror.closest(".ff-ride")?.parentElement ?? mirror.parentElement!).getBoundingClientRect();
          const x = (at.left - clip.left) / k + (mirror.dataset.pinMirror === "left" ? rest : end);
          // In the table's coordinates: its rider carries the scroll.
          mirror.style.transform = `translate(${x}px, ${(at.top - clip.top) / k + scrollTop}px)`;
          mirror.style.width = `${(container as HTMLElement).offsetWidth}px`;
        });
      }
    }
    const picked = Array.from(wrap.querySelectorAll<HTMLElement>("tbody tr[data-state=selected]:not([data-row-dragging])"));
    const viewport = wrap.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    const container = wrap.querySelector("table")?.parentElement;
    const bottomHost = bottomFillHostRef.current;
    if (!picked.length || !viewport || !container) {
      bandsKey.current = "";
      if (host.childElementCount) host.replaceChildren();
      if (bottomHost?.childElementCount) bottomHost.replaceChildren();
      return;
    }
    const base = fadeBase.current;
    // One band per run of selected rows (layout offsets: a row mid-slide
    // reads where it lands).
    const runs: { top: number; bottom: number }[] = [];
    for (const tr of picked) {
      const top = base + tr.offsetTop;
      const bottom = top + tr.offsetHeight;
      const last = runs[runs.length - 1];
      if (last && Math.abs(last.bottom - top) < 1) last.bottom = bottom;
      else runs.push({ top, bottom });
    }
    const key = runs.map((r) => `${r.top}:${r.bottom}`).join(",");
    if (key === bandsKey.current && host.childElementCount && (!bottomHost || bottomHost.childElementCount)) return;
    bandsKey.current = key;
    const bands = runs.flatMap(({ top, bottom }) =>
      (["l", "r"] as const).map((side) => {
        const band = document.createElement("div");
        band.className = side === "l" ? "ff-fade-l" : "ff-fade-r";
        band.style.cssText =
          `position:absolute;top:${top}px;height:${bottom - top}px;width:var(--ff-fade,48px);` +
          (side === "l"
            ? "left:var(--pin-l,0px);background:linear-gradient(to right,var(--active),transparent)"
            : "right:var(--pin-r,0px);background:linear-gradient(to left,var(--active),transparent)");
        return band;
      })
    );
    host.replaceChildren(...bands);
    bottomHost?.replaceChildren(
      ...runs.map(({ top, bottom }) => {
        const band = document.createElement("div");
        band.style.cssText = `position:absolute;left:0;right:0;top:${top}px;height:${bottom - top}px;background:var(--active)`;
        return band;
      })
    );
  }, []);
  // After every render (a selection, a sort, a page turn), and when the
  // rows change size or the table scrolls up and down inside its box.
  useLayoutEffect(() => {
    placeBandsRef.current = placeFadeBands;
    placeFadeBands();
  });
  useEffect(() => {
    const wrap = wrapEl;
    const viewport = wrap?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    const tableNode = wrap?.querySelector("table");
    if (!wrap || !viewport || !tableNode) return;
    const observer = new ResizeObserver(placeFadeBands);
    observer.observe(tableNode);
    observer.observe(wrap);
    viewport.addEventListener("scroll", placeFadeBands, { passive: true });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", placeFadeBands);
    };
  }, [wrapEl, placeFadeBands]);

  // Keys, like a spreadsheet's rows (Google Sheets, Gmail):
  //   ↓ on a header  the first row
  //   ↑ / ↓          the row above / below; Home / End the first / last.
  //                  From a control (checkbox, link, row menu) it's the same
  //                  column's control in that row
  //   Shift + ↑ ↓    grows or shrinks the selection from where it started
  //   X / Enter      selects or clears the focused row (from the row or
  //                  its checkbox). Without a selection column, Enter
  //                  opens the row (onRowClick)
  //   Space          opens the row (onRowClick), else selects it
  //   Enter / Space  on a row that can't be opened or selected, opens or
  //                  closes its sub-rows
  //   ⌘A / Ctrl+A    selects every row, on every page
  //   Esc            clears the selection
  // Rows are focusable whenever they can be selected, opened or expanded,
  // so navigation never depends on a selection column: one tab stop for
  // the body (the row last focused, else the first). A hovered
  // row counts as focused while nothing else is (see below).
  const hasSelection = table.getAllLeafColumns().some((c) => c.id === "select");
  // A drag down the boxes is under way (see startDragSelect).
  const [dragSelecting, setDragSelecting] = useState(false);
  useEffect(() => {
    const key = table.getState;
    dragSelectListeners.set(key, setDragSelecting);
    return () => {
      dragSelectListeners.delete(key);
    };
  }, [table.getState]);
  const rowsFocusable = hasSelection || !!onRowClick || !!onRowReorder || table.getCanSomeRowsExpand();
  // The hover fill says "this row does something". Where nothing does (no
  // click, no box, no menu, no handle, no sub-rows, no editors), there is
  // none. Only the fill goes: what rides the highlight (the box, the
  // handle) and the keyboard's place still follow it.
  const rowHoverOn = rowHover ?? (rowsFocusable || !!onCellEdit || actionsShown);
  // Whether rows can move right now, for the window key listener below
  // (set once the handles are known to show, further down).
  const canMoveRows = useRef(false);
  // The far end of a Shift + arrow range, so the next step can shrink it.
  const rangeHead = useRef<string | null>(null);
  const extendTo = (fromId: string, toId: string) => {
    const ids = rows.map((r) => r.id);
    // A range needs its anchor among these rows (as a shift-click does):
    // one left on another page starts over from the focused row.
    const stored = selectionAnchors.get(table.getState);
    const onPage = stored !== undefined && ids.includes(stored);
    if (!onPage) rangeHead.current = null;
    const anchor = onPage ? stored : fromId;
    const span = (a: string, b: string) => {
      const i = ids.indexOf(a);
      const j = ids.indexOf(b);
      return i === -1 || j === -1 ? [] : ids.slice(Math.min(i, j), Math.max(i, j) + 1);
    };
    const before = new Set(span(anchor, rangeHead.current ?? fromId));
    const after = new Set(span(anchor, toId));
    table.setRowSelection((old) => {
      const next = { ...old };
      for (const id of before) if (!after.has(id)) delete next[id];
      for (const id of after) next[id] = true;
      return next;
    });
    selectionAnchors.set(table.getState, anchor);
    rangeHead.current = toId;
  };
  const toggleRow = (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row?.getCanSelect()) return;
    row.toggleSelected();
    selectionAnchors.set(table.getState, id);
    rangeHead.current = null;
  };
  const focusFirstRow = () => {
    const tr = wrapRef.current?.querySelector<HTMLElement>("tbody tr[data-row-id]");
    if (!tr) return false;
    const target = rowsFocusable
      ? tr
      : tr.querySelector<HTMLElement>('button, a[href], input, [role=checkbox], [tabindex]:not([tabindex="-1"])');
    if (!target) return false;
    target.focus();
    return true;
  };
  // A held key repeats faster than a frame (30 a second and up), and each
  // step that changes the rows is a full commit: undo, redo, a row move.
  // Those take one step per frame; repeats that land before the last step
  // has painted are dropped, so the table keeps pace with the key instead
  // of queueing work it shows late.
  const stepBusy = useRef(false);
  const heldStep = (e: KeyboardEvent<HTMLTableElement>) => {
    if (e.repeat && stepBusy.current) return false;
    stepBusy.current = true;
    requestAnimationFrame(() => {
      stepBusy.current = false;
    });
    return true;
  };
  // Whether a key other than Escape was pressed since the last press of
  // the pointer in the table: Escape after a click (on Select all, say)
  // clears the selection without leaving a focus ring behind. Any key
  // makes the browser show the ring on what has focus, Escape included.
  const keyedSincePointer = useRef(true);
  const onBodyKeyDown = (e: KeyboardEvent<HTMLTableElement>) => {
    const target = e.target as HTMLElement;
    // Typing in a field (a search, an editable cell) keeps its keys.
    if (target.closest("input, textarea, select, [contenteditable=true]")) return;
    const mod = e.metaKey || e.ctrlKey;
    const letter = e.key.toLowerCase();
    if (mod && !e.altKey && ((letter === "z" && e.shiftKey) || (letter === "y" && e.ctrlKey && !e.metaKey)) && onRedo) {
      e.preventDefault();
      if (heldStep(e)) onRedo();
      return;
    }
    if (mod && !e.altKey && !e.shiftKey && letter === "z" && onUndo) {
      e.preventDefault();
      if (heldStep(e)) onUndo();
      return;
    }
    // Keys from a menu or a calendar opened in the table (portalled, but
    // bubbling here through React) are the popup's: its Escape closes it
    // and leaves the selection alone.
    if (!e.currentTarget.contains(target)) return;
    if (hasSelection && mod && !e.altKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      selectAllRows(table, true);
      return;
    }
    if (hasSelection && e.key === "Escape" && Object.keys(table.getState().rowSelection).length) {
      e.preventDefault();
      table.resetRowSelection();
      selectionAnchors.delete(table.getState);
      rangeHead.current = null;
      if (!keyedSincePointer.current) {
        // Focused again, as it was by the click: no ring.
        target.blur();
        target.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      }
      return;
    }
    // Alt + ↑ / ↓ moves rows a place, as Alt + ← / → moves a column from
    // its header: the selected rows when there are any, whichever row the
    // keys come from (the selection is what's being worked on, so pointing
    // elsewhere doesn't change what moves); else the row itself.
    if (reorderShown && onRowReorder && e.altKey && !mod && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      if (sorted) {
        e.preventDefault();
        if (!e.repeat) setSortAsk(true);
        return;
      }
      const tr = target.closest<HTMLElement>("tbody tr[data-row-id]");
      const row = tr === target ? rows.find((r) => r.id === tr.dataset.rowId) : undefined;
      const tops = rows.filter((r) => r.depth === 0);
      const picked = tops.filter((r) => r.getIsSelected());
      if (row && (picked.length > 0 || row.depth === 0)) {
        e.preventDefault();
        const up = e.key === "ArrowUp";
        // Selected rows step together past the row before the first of
        // them (or after the last), closing any gaps between them.
        const moving = picked.length > 0 ? picked : [row];
        const ref = up ? tops[tops.indexOf(moving[0]) - 1] : tops[tops.indexOf(moving[moving.length - 1]) + 1];
        if (ref && heldStep(e)) {
          // A held key steps without the slide: a move every frame leaves
          // no time for one, and reading every row's place to start it
          // was most of what each step cost.
          if (!e.repeat) captureLayout();
          // The row the keys came from keeps focus and the highlight when
          // it is one of those moving; a row only pointed at stays as it is.
          if (moving.includes(row)) refocusRow.current = row.id;
          onRowReorder({ rows: moving, target: ref, place: up ? "before" : "after" });
        }
        return;
      }
    }
    if (mod || e.altKey) return;
    if (target.closest("thead")) {
      // A header steps down into the rows.
      if (e.key === "ArrowDown" && focusFirstRow()) e.preventDefault();
      return;
    }
    const tr = target.closest<HTMLTableRowElement>("tbody tr[data-row-id]");
    if (!tr) return;
    const id = tr.dataset.rowId!;
    const onRow = target === tr;
    // The row's checkbox (or its cell) toggles like the row itself; Enter
    // on a link or the row menu keeps its own meaning.
    const onBox = !!target.closest("[role=checkbox], [data-select-hit]");
    const key = e.key.toLowerCase();
    if (hasSelection && !e.repeat && (key === "x" || (key === "enter" && (onRow || onBox)))) {
      e.preventDefault();
      toggleRow(id);
      return;
    }
    if (onRow && (e.key === "Enter" || e.key === " ") && !e.repeat) {
      const row = rows.find((r) => r.id === id);
      if (!row) return;
      if (onRowClick) {
        e.preventDefault();
        onRowClick(row);
      } else if (e.key === " " && hasSelection) {
        e.preventDefault();
        toggleRow(id);
      } else if (row.getCanExpand()) {
        // Nothing else to do with the row: the key opens or closes it.
        e.preventDefault();
        toggleExpanded(row, !row.getIsExpanded());
      }
      return;
    }
    // Sub-rows, as in a tree: → opens a row, or steps into its first child
    // once open; ← closes it, or steps up to its parent.
    if (onRow && !e.shiftKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      const row = rows.find((r) => r.id === id);
      if (!row) return;
      const step = (to: Element | null | undefined) => {
        if (!(to instanceof HTMLElement)) return;
        e.preventDefault();
        to.focus({ preventScroll: true });
        revealRow(to, fill ? (wrapRef.current?.querySelector("thead")?.offsetHeight ?? 0) : 0);
      };
      if (e.key === "ArrowRight") {
        if (row.getCanExpand() && !row.getIsExpanded()) {
          e.preventDefault();
          toggleExpanded(row, true);
        } else if (row.getIsExpanded()) step(tr.nextElementSibling);
      } else if (row.getIsExpanded()) {
        e.preventDefault();
        toggleExpanded(row, false);
      } else if (row.parentId) {
        step(tr.parentElement?.querySelector(`tr[data-row-id="${CSS.escape(row.parentId)}"]`));
      }
      return;
    }
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    const bodyRows = Array.from((tr.parentElement as HTMLTableSectionElement).rows).filter(
      (r) => r.dataset.rowId
    );
    const from = bodyRows.indexOf(tr);
    const order =
      e.key === "ArrowUp"
        ? bodyRows.slice(0, from).reverse()
        : e.key === "ArrowDown"
          ? bodyRows.slice(from + 1)
          : e.key === "Home"
            ? bodyRows.slice(0, from)
            : bodyRows.slice(from + 1).reverse();
    // From the row itself, the next row; from a control, the same column's
    // control in the next row that has one.
    const col = target.closest("td")?.cellIndex ?? -1;
    const control = (r: HTMLTableRowElement): HTMLElement | null =>
      onRow
        ? r
        : (r.cells[col]?.querySelector<HTMLElement>(
            'button, a[href], input, [role=checkbox], [tabindex]:not([tabindex="-1"])'
          ) ?? null);
    const next = order.find((r) => control(r));
    if (!next) return;
    e.preventDefault();
    control(next)!.focus({ preventScroll: true });
    // Arrows keep one row ahead in view, so you see what's next before you
    // reach it; Home / End just bring their row in.
    const ahead =
      e.key === "ArrowUp" || e.key === "ArrowDown" ? (order[order.indexOf(next) + 1] ?? next) : next;
    revealRow(ahead, fill ? (wrapRef.current?.querySelector("thead")?.offsetHeight ?? 0) : 0);
    if (hasSelection && e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      extendTo(id, next.dataset.rowId!);
    } else if (!e.shiftKey) {
      rangeHead.current = null;
    }
  };
  // A hovered row counts as focused: a row key moves focus to the row under
  // the pointer and runs there, so you can point at a row and carry on from
  // the keyboard. It applies while focus rests on the page (or a preview
  // frame around the table), or on a row or its controls when the pointer
  // has moved since the last key (a resting pointer doesn't pull focus back
  // while the keys walk away from it). Window capture, so the table answers
  // before page shortcuts; the original key stops and its replay starts
  // from the row.
  useEffect(() => {
    if (!rowsFocusable) return;
    // Read live, never captured: the ScrollArea root can remount (filling
    // switches its orientation), and a listener on the old one hears
    // nothing, which left hover pickup working only the first time.
    let pointerFresh = false;
    let last: { x: number; y: number } | null = null;
    // Only a real move counts: a scroll under a still pointer fires moves at
    // the same spot, and those mustn't hand the keys back to the hover.
    const onPointerMove = (e: globalThis.PointerEvent) => {
      if (last && last.x === e.clientX && last.y === e.clientY) return;
      last = { x: e.clientX, y: e.clientY };
      if (wrapRef.current?.contains(e.target as Node)) pointerFresh = true;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    const ROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " ", "x", "X", "Escape", "a", "A"]);
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || !ROW_KEYS.has(e.key)) return;
      const mod = e.metaKey || e.ctrlKey;
      // Alt + ↑ / ↓ moves the row under the pointer, where rows reorder.
      const move =
        e.altKey && !mod && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && canMoveRows.current;
      // ⌘A / Ctrl+A is the only other modified key; a bare A is the page's.
      if ((e.key === "a" || e.key === "A") !== mod || (e.altKey && !move)) return;
      // Select-all and clear only when they'd do something, so Escape still
      // closes what the page has open.
      if (mod && !hasSelection) return;
      // X selects; without a selection column it's the page's.
      if ((e.key === "x" || e.key === "X") && !hasSelection) return;
      if (e.key === "Escape" && !(hasSelection && Object.keys(table.getState().rowSelection).length)) return;
      const wrap = wrapRef.current;
      if (!wrap) return;
      const active = document.activeElement as HTMLElement | null;
      const resting = !active || active === document.body || active.contains(wrap);
      // Focus on a row or a control in one (not a field being typed in).
      const inRows =
        !!active?.closest("tbody tr[data-row-id]") &&
        wrap.contains(active) &&
        !active.closest("input, textarea, select, [contenteditable=true]");
      const fresh = pointerFresh;
      pointerFresh = false;
      // ⌘A over the table is the table's wherever focus was left, short of
      // a field being typed in or an open popup: a button pressed last
      // (Rows per page, a toolbar tool) keeps focus, and the key then
      // selected every word on the page instead of the rows. Over the
      // header too, where it goes through the row holding the tab stop.
      const selectAll =
        mod &&
        wrap.matches(":hover") &&
        // Not the replay below, which starts from a row.
        !active?.closest("tbody tr[data-row-id]") &&
        !active?.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=menu], [role=listbox]");
      const tr =
        wrap.querySelector<HTMLElement>("tbody tr[data-row-id]:hover") ??
        (selectAll ? wrap.querySelector<HTMLElement>("tbody tr[data-row-id][tabindex='0']") : null);
      if (!tr || !(resting || selectAll || (inRows && fresh && !tr.contains(active)))) return;
      e.preventDefault();
      e.stopPropagation();
      tr.focus({ preventScroll: true });
      tr.dispatchEvent(
        new globalThis.KeyboardEvent("keydown", {
          key: e.key,
          code: e.code,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
          metaKey: e.metaKey,
          ctrlKey: e.ctrlKey,
          bubbles: true,
          cancelable: true,
        })
      );
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointermove", onPointerMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- table is one object for its life
  }, [rowsFocusable, hasSelection]);
  // The body keeps exactly one tab stop. The stop roves in the DOM (see the
  // rows' onFocus) while each row still renders its own, so a sort could
  // leave two rows with one, and a filter none.
  useLayoutEffect(() => {
    if (!rowsFocusable) return;
    const body = wrapRef.current?.querySelector("tbody");
    if (!body) return;
    const stops = Array.from(body.querySelectorAll<HTMLElement>("tr[data-row-id][tabindex='0']"));
    if (stops.length === 0) {
      const first = body.querySelector<HTMLElement>("tr[data-row-id]");
      if (first) first.tabIndex = 0;
      return;
    }
    if (stops.length === 1) return;
    const keep = stops.find((tr) => tr.contains(document.activeElement)) ?? stops[0];
    for (const tr of stops) if (tr !== keep) tr.tabIndex = -1;
  });
  // The table scrolling sideways while an editor's popup is open (a menu,
  // a list, a calendar) closes the popup, as Esc would, rather than let it
  // ride its trigger out of the table's box. The reveal's own scroll (an
  // editor bringing its cell into view) doesn't count.
  useEffect(() => {
    const viewport = wrapRef.current?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!viewport) return;
    let x = viewport.scrollLeft;
    const onScroll = () => {
      if (viewport.scrollLeft === x) return;
      x = viewport.scrollLeft;
      if (holds.current === 0) return;
      if (performance.now() - Number(viewport.dataset.revealedAt ?? 0) < 400) return;
      const active = document.activeElement;
      if (!active || wrapRef.current?.contains(active)) {
        // Focus on the trigger (a menu that keeps focus there) or nowhere.
        const open = wrapRef.current?.querySelector<HTMLElement>("tbody [aria-expanded=true]");
        open?.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        return;
      }
      active.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    };
    viewport.addEventListener("scroll", onScroll, { passive: true });
    return () => viewport.removeEventListener("scroll", onScroll);
  });

  const registerFocus = (table as Partial<DataTableExtras>)._registerFocus;
  const registerRoot = (table as Partial<DataTableExtras>)._registerRoot;
  useLayoutEffect(() => {
    registerFocus?.(focusFirstRow);
    registerRoot?.(() => wrapRef.current);
  });

  // With sub-rows, the first data column carries the chevron and the
  // indent.
  const expanderId = table.getCanSomeRowsExpand()
    ? visible.find((c) => c.accessorFn !== undefined)?.id
    : undefined;

  // Rows move by their handle (rowHandleColumn) while nothing sorts them.
  // A sort decides the order, so a move can't hold under one: the handles
  // stay, and a move (a row dropped, Alt + ↑ / ↓ pressed) asks whether to
  // remove the sort first rather than doing nothing or dropping it unasked.
  const reorderShown = !!onRowReorder && !loading && visible[0]?.id === "drag";
  const sorted = table.getState().sorting.length > 0;
  const [sortAsk, setSortAsk] = useState(false);
  // The drop that raised the question, made once the sort is removed.
  const pendingMove = useRef<DataTableRowMove<TData> | null>(null);
  useLayoutEffect(() => {
    canMoveRows.current = reorderShown;
  });
  // A copy of the dragged row follows the pointer and a line marks where
  // it would land; both are placed straight on their elements, so a drag
  // re-renders nothing until it ends.
  const [rowGhost, setRowGhost] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    count: number;
    /** More rows are carried than the copy has room to show. */
    cut: boolean;
    /** The carried rows: while they ride in the copy, the ones left in
     *  place drop their selection fill (the copy keeps it, checks and all). */
    ids: readonly string[];
  } | null>(null);
  const rowGhostRef = useRef<HTMLDivElement>(null);
  const dropLineRef = useRef<HTMLDivElement>(null);
  const draggedRow = useRef<HTMLTableRowElement | null>(null);
  // Every row the drag carries and where it sits in the copy, from the
  // copy's top.
  const draggedRows = useRef<{ el: HTMLElement; top: number; height: number }[]>([]);
  const ghostUp = rowGhost !== null;
  const ghostShape = shape.bg;
  useLayoutEffect(() => {
    const host = rowGhostRef.current;
    const tr = draggedRow.current;
    const source = tr?.closest("table");
    if (!ghostUp || !host || !tr || !source) return;
    const slot = host.querySelector<HTMLElement>("[data-row-ghost-row]");
    if (!slot) return;
    // The row itself, copied as it looks right now: a one-row table with
    // the real one's classes (its type), each cell at the width it has,
    // and what the row took from the table around it written onto the copy
    // (the cell padding, the chevron's inset, how opaque a frozen cell is),
    // since the copy lives outside it.
    const rowCss = getComputedStyle(tr);
    const scrollLeft = wrapRef.current?.querySelector("[data-slot=scroll-area-viewport]")?.scrollLeft ?? 0;
    const carried = draggedRows.current.length
      ? draggedRows.current
      : [{ el: tr as HTMLElement, top: 0, height: tr.offsetHeight }];
    // Rows that touch share a block; rows apart keep the gap between them,
    // so the copy reads as the selection it is, where it is.
    const runs: (typeof carried)[] = [];
    for (const item of carried) {
      const run = runs[runs.length - 1];
      const last = run?.[run.length - 1];
      if (last && Math.abs(last.top + last.height - item.top) < 1) run.push(item);
      else runs.push([item]);
    }
    const blocks = runs.map((run) => {
      const block = document.createElement("div");
      // Each block is lifted like a dragged header: the --active fill over
      // the page background. The fill lies over the copy, so frozen cells
      // (opaque) take it with the rest.
      block.className = cn(GHOST_BLOCK, ghostShape);
      block.style.top = `${run[0].top}px`;
      block.style.height = `${run.reduce((sum, item) => sum + item.height, 0)}px`;
      const copy = document.createElement("table");
      copy.className = source.className;
      copy.style.cssText = `table-layout:fixed;min-width:0;width:${tr.offsetWidth}px;--table-cell-py:${rowCss.getPropertyValue("--table-cell-py")}`;
      const body = document.createElement("tbody");
      for (const { el: from } of run) {
        const row = from.cloneNode(true) as HTMLElement;
        row.removeAttribute("data-row-id");
        row.removeAttribute("data-row-dragging");
        row.classList.remove("is-active");
        Array.from(row.children).forEach((cell, i) => {
          const origin = from.children[i] as HTMLElement;
          const css = getComputedStyle(origin);
          // Held to its width from both sides: a column's own min or max
          // width would otherwise size the copy's cell differently.
          const w = origin.getBoundingClientRect().width;
          // Frozen cells stay sticky: the copy scrolls sideways as far as
          // the table has, so they sit where the row's do, over what
          // passed under.
          (cell as HTMLElement).style.cssText +=
            `;box-sizing:border-box;width:${w}px;min-width:${w}px;max-width:${w}px;--ff-pin:${css.getPropertyValue("--ff-pin") || 0};--expander-pl:${css.getPropertyValue("--expander-pl")}`;
        });
        // The handle shows on the row that was grabbed, and each row's
        // box, as they do on the row under the pointer (there, the
        // highlight carries them).
        row.querySelectorAll<HTMLElement>("[data-row-handle], [data-select-hit]").forEach((el) => {
          if (el.matches("[data-row-handle]")) {
            if (from !== tr) return;
            el.style.display = "flex";
          }
          el.style.setProperty("opacity", "1", "important");
        });
        body.append(row);
      }
      copy.append(body);
      block.append(copy);
      return block;
    });
    slot.replaceChildren(...blocks);
    for (const block of blocks) block.scrollLeft = scrollLeft;
    // The shape is read when the drag starts; it can't change during one.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the shape is fixed during a drag
  }, [ghostUp]);

  /** Where a set of top-level rows would land for a pointer at `y`: the
   *  row to put them next to and the line to draw, or null where the drop
   *  would change nothing. Sub-rows travel with their parent, so the gaps
   *  are the ones between top-level rows. */
  const rowDropTarget = (body: HTMLElement, y: number, moving: Set<string>) => {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const groups: { row: Row<TData>; top: number; bottom: number }[] = [];
    body.querySelectorAll<HTMLElement>(":scope > tr[data-row-id]").forEach((el) => {
      const row = byId.get(el.dataset.rowId!);
      if (!row) return;
      const rect = el.getBoundingClientRect();
      if (row.depth === 0) groups.push({ row, top: rect.top, bottom: rect.bottom });
      else if (groups.length) groups[groups.length - 1].bottom = rect.bottom;
    });
    if (!groups.length) return null;
    // The gap the pointer is nearest: before group `gap`, or after the last.
    const found = groups.findIndex((g) => y < (g.top + g.bottom) / 2);
    const gap = found < 0 ? groups.length : found;
    const line = gap < groups.length ? groups[gap].top : groups[groups.length - 1].bottom;
    const staying = groups.filter((g) => !moving.has(g.row.id));
    const index = groups.slice(0, gap).filter((g) => !moving.has(g.row.id)).length;
    const after = [
      ...staying.slice(0, index).map((g) => g.row.id),
      ...groups.filter((g) => moving.has(g.row.id)).map((g) => g.row.id),
      ...staying.slice(index).map((g) => g.row.id),
    ];
    if (!staying.length || after.every((id, i) => id === groups[i].row.id)) return null;
    return index < staying.length
      ? { target: staying[index].row, place: "before" as const, line }
      : { target: staying[staying.length - 1].row, place: "after" as const, line };
  };

  const startRowDrag = (e: PointerEvent<HTMLTableElement>) => {
    const handle = (e.target as Element).closest("[data-row-handle]");
    if (!reorderShown || !onRowReorder || e.button !== 0 || !handle || !e.currentTarget.contains(handle)) return;
    const tr = handle.closest<HTMLTableRowElement>("tbody tr[data-row-id]");
    const body = tr?.parentElement;
    const wrap = wrapRef.current;
    const row = rows.find((r) => r.id === tr?.dataset.rowId);
    if (!tr || !body || !wrap || !row) return;
    // No text selection, and no focus on the handle.
    e.preventDefault();
    // A selected row carries the page's other selected rows with it.
    const moving = row.getIsSelected() ? rows.filter((r) => r.depth === 0 && r.getIsSelected()) : [row];
    const ids = new Set(moving.map((r) => r.id));
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = tr.getBoundingClientRect();
    let moved = false;
    let lastY = startY;
    let frame = 0;
    let lastTime = 0;
    let target: ReturnType<typeof rowDropTarget> = null;
    // What scrolls the rows up and down: the table's own box when it
    // fills its parent, else the nearest scrolling ancestor, else the page.
    let scroller: HTMLElement | null = fill ? wrap.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]") : null;
    for (let el = wrap.parentElement; !scroller && el && el !== document.body; el = el.parentElement) {
      const overflow = getComputedStyle(el).overflowY;
      if ((overflow === "auto" || overflow === "scroll") && el.scrollHeight > el.clientHeight) scroller = el;
    }
    const place = (clientY: number) => {
      // The copy stays over the rows: it stops at the first and the last.
      const bounds = body.getBoundingClientRect();
      const top = Math.min(Math.max(rect.top + clientY - startY, bounds.top), bounds.bottom - rect.height);
      if (rowGhostRef.current) rowGhostRef.current.style.transform = `translateY(${top - rect.top}px)`;
      // The drop follows where the row is being carried, not where its
      // copy stops: held at the first row, the copy's middle is that row's
      // middle, which never read as "above it", so nothing could be
      // dropped first.
      target = rowDropTarget(body, rect.top + clientY - startY + rect.height / 2, ids);
      const line = dropLineRef.current;
      if (!line) return;
      const box = wrap.getBoundingClientRect();
      line.style.display = target ? "block" : "none";
      if (target) {
        // 1px, over the rule between the two rows.
        line.style.top = `${Math.round(target.line) - 1}px`;
        line.style.left = `${box.left}px`;
        line.style.width = `${box.width}px`;
      }
    };
    // Near the top or bottom edge of what scrolls, it scrolls that way, so
    // a row can be carried to one that's out of view.
    const edgeScroll = (now: number) => {
      frame = requestAnimationFrame(edgeScroll);
      const dt = lastTime ? Math.min(now - lastTime, EDGE_SCROLL_MAX_DT) : 16;
      lastTime = now;
      const box = scroller?.getBoundingClientRect();
      const top = Math.max(box?.top ?? 0, 0);
      const bottom = Math.min(box?.bottom ?? window.innerHeight, window.innerHeight);
      const pull = (d: number) => Math.min(1, Math.max(0, (EDGE_SCROLL_BAND - d) / EDGE_SCROLL_BAND));
      const speed = (d: number) => Math.round((EDGE_SCROLL_SPEED * pull(d) * dt) / 1000);
      const step =
        lastY - top < EDGE_SCROLL_BAND ? -speed(lastY - top) : bottom - lastY < EDGE_SCROLL_BAND ? speed(bottom - lastY) : 0;
      if (!step) return;
      if (scroller) scroller.scrollTop += step;
      else window.scrollBy(0, step);
      place(lastY);
    };
    const groupOf = (el: HTMLElement) => {
      // The row and the sub-rows under it.
      const out = [el];
      for (let next = el.nextElementSibling as HTMLElement | null; next; next = next.nextElementSibling as HTMLElement | null) {
        const r = rows.find((x) => x.id === next!.dataset.rowId);
        if (!r || r.depth === 0) break;
        out.push(next);
      }
      return out;
    };
    const marked: HTMLElement[] = [];
    const onMove = (ev: globalThis.PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
      if (!moved) {
        moved = true;
        draggedRow.current = tr;
        const box = wrap.getBoundingClientRect();
        body.querySelectorAll<HTMLElement>(":scope > tr[data-row-id]").forEach((el) => {
          if (ids.has(el.dataset.rowId!)) marked.push(...groupOf(el));
        });
        // The copy shows every carried row where it is: rows apart keep
        // the gap between them, and the grabbed one stays under the
        // pointer. A selection spread past 60% of the window is stacked
        // instead (the grabbed row first, so it always shows), cut short,
        // and says how many rows it carries.
        const boxes = marked.map((el) => el.getBoundingClientRect());
        const first = boxes[0]?.top ?? rect.top;
        const span = boxes.length ? boxes[boxes.length - 1].bottom - first : rect.height;
        const room = Math.max(rect.height, window.innerHeight * 0.6);
        const cut = span > room;
        if (cut) {
          const order = [tr, ...marked.filter((el) => el !== tr)];
          let at = 0;
          draggedRows.current = order.map((el) => {
            const height = el.getBoundingClientRect().height;
            const item = { el, top: at, height };
            at += height;
            return item;
          });
        } else {
          draggedRows.current = marked.map((el, i) => ({ el, top: boxes[i].top - first, height: boxes[i].height }));
        }
        // Marked before the copy renders: what draws the rows' fills reads
        // the mark in that same render.
        marked.forEach((el) => el.setAttribute("data-row-dragging", ""));
        // As wide as the table's visible box, the rows inside it scrolled
        // sideways as far as the table is.
        flushSync(() =>
          setRowGhost({
            top: cut ? rect.top : first,
            left: box.left,
            width: box.width,
            height: Math.min(span, room),
            count: moving.length,
            cut,
            ids: [...ids],
          })
        );

        frame = requestAnimationFrame(edgeScroll);
      }
      lastY = ev.clientY;
      place(lastY);
    };
    const detach = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      marked.forEach((el) => el.removeAttribute("data-row-dragging"));
      draggedRow.current = null;
      draggedRows.current = [];
      dragCleanup.current = null;
      setRowGhost(null);
    };
    const onUp = () => {
      const drop = moved ? target : null;
      detach();
      if (!drop) return;
      const move = { rows: moving, target: drop.target, place: drop.place };
      // Sorted: the row drags as usual, and the drop asks about the sort.
      // The move waits for the answer.
      if (sorted) {
        pendingMove.current = move;
        setSortAsk(true);
        return;
      }
      captureLayout();
      onRowReorder(move);
    };
    const onCancel = () => detach();
    // Escape puts the row back.
    const onKey = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      detach();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
    dragCleanup.current = detach;
  };

  // A row moved from the keyboard keeps focus (its element is put back in
  // the page at its new place, which drops focus on the way) and keeps the
  // highlight.
  const refocusRow = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = refocusRow.current;
    if (id === null) return;
    refocusRow.current = null;
    const tr = wrapRef.current?.querySelector<HTMLElement>(`tbody tr[data-row-id="${CSS.escape(id)}"]`);
    if (!tr) return;
    if (document.activeElement !== tr) tr.focus();
    // The highlight goes with it: the row stays lit, with its handle and
    // box, at its new place. (Left alone, the fill kept the old place: the
    // row that slid under a resting pointer, or none.)
    tr.dispatchEvent(new CustomEvent(TABLE_HIGHLIGHT_EVENT, { bubbles: true }));
  });

  // Where the carried box sits: 8px into the boxes' column, when only the
  // handles' column comes before it. -1 with no boxes there.
  const boxColumn = visible.findIndex((c) => c.id === "select");
  const boxAt =
    boxColumn === 0 ? 8 : boxColumn === 1 && visible[0].id === "drag" ? HANDLE_WIDTH + 8 : -1;
  // A frozen column's cells are opaque and cover the highlight behind the
  // table, so its box (or grip) is carried over them instead (PinnedMarkers).
  const boxPinned = boxAt >= 0 && pins.select?.side === "left";
  const gripPinned = reorderShown && pins.drag?.side === "left";

  // The column whose header menu is open. Its header stays pressed, as
  // every trigger does while its popup is open: the layer under the menu
  // takes the pointer off the table, and the header's hover fill went
  // out with it, leaving the menu hanging from an unmarked header.
  const [heldHead, setHeldHead] = useState<string | null>(null);
  const onMenuOpenChange = useCallback(
    (columnId: string, open: boolean) => setHeldHead((old) => (open ? columnId : old === columnId ? null : old)),
    []
  );
  const headerMenu = useMemo(
    () => ({ table: table as TanStackTable<unknown>, reorder: reorderColumns, onMenuOpenChange }),
    [table, reorderColumns, onMenuOpenChange]
  );
  // The row a right-click opened the menu for.
  const rowMenu = table.getAllLeafColumns().find((c) => c.columnDef.meta?.rowMenu)?.columnDef.meta?.rowMenu;
  const [menuRowId, setMenuRowId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRow = menuRowId ? table.getCoreRowModel().rowsById[menuRowId] : undefined;

  // Where that header sits in the header row's gliding fill (a filled
  // table's headers draw their own, marked `data-held`).
  const heldAt = heldHead && !fill ? (table.getHeaderGroups().at(-1)?.headers.findIndex((h) => h.column.id === heldHead) ?? -1) : -1;
  const heldHeadIndex = heldAt >= 0 ? heldAt : null;
  const tableEl = (
    <EditContext.Provider value={stableEditing}>
    <Table
      size={size}
      // Selected rows on this page get CheckboxGroup's merged fill.
      // Rows riding in the drag's copy leave no fill behind: the copy
      // carries it.
      selectedIndices={rows.flatMap((row, i) => (row.getIsSelected() && !rowGhost?.ids.includes(row.id) ? [i] : []))}
      snapKey={expandTick}
      fastSelection={dragSelecting}
      hideHeadHighlight={!!drag}
      heldHeadIndex={heldHeadIndex}
      // The handles' and the boxes' columns, leading: one grip and one
      // empty box ride the highlight.
      onHighlightFrame={placeHoverFade}
      selectionMirrors={selectionMirrors}
      hoverMarker={
        !loading && (reorderShown || boxAt >= 0)
          ? (i) => {
              const row = rows[i];
              const grip = reorderShown && <HandleMarker top={alignTop} shown={!!row && row.depth === 0} />;
              const box = boxAt >= 0 && (
                <SelectMarker
                  top={alignTop}
                  left={boxAt}
                  shown={!!row && row.getCanSelect() && !row.getIsSelected() && !row.getIsSomeSelected()}
                />
              );
              return (
                <>
                  {!gripPinned && grip}
                  {!boxPinned && box}
                  {pinMarkerHost &&
                    (gripPinned || boxPinned) &&
                    createPortal(
                      <PinnedMarkers index={i} wrap={wrapEl}>
                        {gripPinned && grip}
                        {boxPinned && box}
                      </PinnedMarkers>,
                      pinMarkerHost
                    )}
                </>
              );
            }
          : undefined
      }
      data-row-reorder={reorderShown || undefined}
      onPointerDown={startRowDrag}
      // The skeleton rows are aria-hidden; this tells assistive tech the
      // table is loading rather than empty.
      aria-busy={loading || undefined}
      onKeyDown={onBodyKeyDown}
      onPointerDownCapture={() => {
        keyedSincePointer.current = false;
      }}
      onKeyDownCapture={(e) => {
        if (e.key !== "Escape") keyedSincePointer.current = true;
      }}
      // Fixed layout keeps the widths you set. The min width is every
      // column's width summed, so past the box the table scrolls instead of
      // crushing the column that takes the rest.
      className={cn(
        sized && "table-fixed",
        // Most of the gap between box and text (8px of its 12) belongs to
        // the column after the boxes, not the boxes: its header fill then
        // starts 8px before the label instead of on it.
        "[&_[data-column-id=select]+[data-column-id]]:pl-2",
        // Measuring (see `natural`): every cell at its one-line width.
        // The rows being carried step back while their copy is out.
        // Important: a row keeps an inline opacity from its last animation,
        // which a plain rule here lost to (the rows stayed at full strength).
        "[&_tr[data-row-dragging]]:opacity-40!",
        // And a carried column's cells. A frozen cell dims its content
        // only: its own surface still has to cover what scrolls under it.
        "[&_td[data-column-dragging]:not(.sticky)]:opacity-40 [&_td.sticky[data-column-dragging]>*:not([aria-hidden])]:opacity-40",
        "[&[data-measuring]_:is(th,td)]:!w-auto [&[data-measuring]_:is(th,td)]:!max-w-none [&[data-measuring]_*]:!whitespace-nowrap",
        // The sub-row guides start from the first column's left padding.
        sizeClasses.variant === "compact" ? "[--expander-pl:10px]" : "[--expander-pl:12px]",
        "[&_[data-column-id=select]+[data-column-id]]:[--expander-pl:8px]",
        className
      )}
      style={
        sized
          ? {
              minWidth:
                (resizeColumns
                  ? table.getTotalSize()
                  : Object.values(fitted ?? {}).reduce((sum, w) => sum + w, 0)) -
                (actionsShown && sizeClasses.variant === "compact" ? ACTIONS_COMPACT_TRIM : 0),
            }
          : undefined
      }
    >
      <HeaderMenuContext.Provider value={headerMenu}>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          // Sticky header rows ride above the body rows (both z-10 by
          // default, and later rows would paint over earlier ones).
          <TableRow key={group.id} ref={headRowRef} keepRule={fill} className={fill ? "z-20" : undefined}>
            {group.headers.map((header, headerIndex) => {
              const column = header.column;
              const meta = column.columnDef.meta;
              const sorted = column.getIsSorted();
              const movable = reorderColumns && !header.isPlaceholder && canReorder(column);
              // A header takes the hover (the fill, the pointer, the lifted
              // label) only where a click on it does something: it moves,
              // sorts, or its menu has a filter or a freeze to offer. A
              // data column with none of those is a label. The selection
              // column's header acts too: the whole cell selects all.
              const acts =
                column.id === "select" ||
                movable ||
                column.getCanSort() ||
                (!!column.accessorFn &&
                  ((!!(table as Partial<DataTableExtras>).canOpenFilter?.() && column.getCanFilter()) ||
                    (column.getCanPin() && column.getIsPinned() !== "right")));
              // The flex column has a handle too: its width is the least it
              // takes, so dragging it wider grows the table.
              const resizable = resizeColumns && column.getCanResize();
              const label = meta?.label ?? (typeof column.columnDef.header === "string" ? column.columnDef.header : column.id);
              const dropSide = drag && drag.refId === column.id && drag.id !== column.id ? drag.place : undefined;
              return (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  // Headers that act join the header row's gliding fill (a
                  // filled table's sticky headers paint over it, so they
                  // keep a fill of their own).
                  hoverIndex={!fill && acts ? headerIndex : undefined}
                  data-held={heldHead === column.id || undefined}
                  aria-sort={
                    sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
                  }
                  data-column-id={column.id}
                  data-reorderable={movable || undefined}
                  data-drop={dropSide}
                  data-dragging={drag?.id === column.id || undefined}
                  onPointerDown={movable ? (e) => startDrag(e, column.id) : undefined}
                  onKeyDown={movable ? (e) => moveByKey(e, column.id) : undefined}
                  // The whole cell opens the header's menu, padding and the
                  // space past the label included: a click anywhere else in
                  // it goes to the header's button (shift kept, for a
                  // multi-column sort).
                  onClick={(e) => {
                    const target = e.target as Element;
                    // Only the cell's own clicks: React bubbles the header
                    // menu's (portalled) item clicks up through here, and
                    // reopening it made a pick look like it never closed.
                    if (!e.currentTarget.contains(target)) return;
                    if (target.closest("button, a, input, [role=checkbox], [data-resize-handle]")) return;
                    const trigger = e.currentTarget.querySelector<HTMLButtonElement>("button[aria-haspopup=menu]:not([aria-hidden])");
                    if (!trigger) return;
                    const shiftKey = e.shiftKey;
                    trigger.focus({ preventScroll: true });
                    // After this click has finished: opened during it, the
                    // menu would read the same click as one outside it and
                    // close at once.
                    setTimeout(() => trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey })));
                  }}
                  // A column with no width of its own (one shown after the
                  // widths were read) shares what's left with the flex one.
                  style={{
                    ...(sized &&
                    column.id !== restId &&
                    (resizeColumns
                      ? column.id in sizing || column.columnDef.size !== undefined
                      : fitted?.[column.id] !== undefined)
                      ? { width: widthOf(column.id, header.getSize()) }
                      : undefined),
                    ...pinProps(pins[column.id]).style,
                  }}
                  className={cn(
                    // Headers step back to muted so the content leads.
                    "group/th relative text-muted-foreground",
                    pinProps(pins[column.id]).className,
                    // Filled, the header stays put while the rows scroll,
                    // and once they do, a hairline separates it from the rows
                    // passing under: the frozen columns' edge color (an 8%
                    // tint of the text color), so every line that marks
                    // content passing under something is the same one.
                    fill && [
                      "sticky top-0 bg-background",
                      // The cell's own bottom border takes the color (the
                      // row fades it over 80ms), under the boxes' column
                      // too, which has no rule at rest. A shadow inside the
                      // cell sat on top of that border: two lines, 2px.
                      "group-data-scrolled/scroll:border-b-foreground/[0.08]!",
                    ],
                    movable && "touch-none select-none",
                    // The dragged header steps back with its column while
                    // their copy is out (see the cells' rule on the table).
                    "data-dragging:[&>*:not([data-resize-handle],[aria-hidden])]:opacity-40",
                    // A header that sorts or moves behaves like a ghost
                    // Button: its label lifts from muted to foreground on
                    // hover. Its fill is the header row's gliding one,
                    // which Table turns --active while pressed: one surface.
                    acts &&
                      "cursor-pointer hover:text-foreground transition-colors duration-80",
                    // Filled, the sticky header paints over that fill, so
                    // the cell draws its own, the same way: --hover, then
                    // --active, clear of the header's bottom line. Once it
                    // drags, the ghost takes over and the slot stays empty.
                    // A frozen header's own surface would cover it: that
                    // one draws the fill in its pin layers below.
                    fill &&
                      !pins[column.id] &&
                      acts && [
                        "after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:bottom-px after:-z-10 after:bg-transparent after:transition-[background-color] after:duration-80",
                        "not-data-dragging:hover:after:bg-hover not-data-dragging:active:after:bg-active",
                        // Its menu open: pressed until it closes.
                        "data-held:after:bg-active!",
                        PRESS_RADIUS[shape.variant],
                      ],
                    meta?.className
                  )}
                >
                  {pins[column.id] && (
                    <PinLayers pin={pins[column.id]}>
                      {/* Opaque, a pinned header covers the row's gliding
                          fill: it draws its own, the same way. */}
                      {acts && (
                        <span
                          className={cn(
                            "absolute inset-x-0 top-0 bottom-px bg-transparent transition-[background-color] duration-80",
                            "group-hover/th:bg-hover group-active/th:bg-active",
                            // Its menu open: pressed until it closes.
                            "group-data-held/th:bg-active!",
                            fill ? PRESS_RADIUS_PINNED[shape.variant] : shape.bg
                          )}
                        />
                      )}
                    </PinLayers>
                  )}
                  {header.isPlaceholder ? null : typeof column.columnDef.header === "string" &&
                    column.accessorFn ? (
                    // A plain-text header on a data column gets the same
                    // header as DataTableColumnHeader: its menu (sort,
                    // filter, move, freeze) and, if it sorts, the arrow.
                    <DataTableColumnHeader column={column} title={column.columnDef.header} />
                  ) : typeof column.columnDef.header === "string" && meta?.icon ? (
                    <HeaderLabel icon={meta.icon} title={column.columnDef.header} />
                  ) : (
                    flexRender(column.columnDef.header, header.getContext())
                  )}
                  {resizable && (
                    <ResizeHandle
                      label={label}
                      width={header.getSize()}
                      resizing={column.getIsResizing()}
                      onStart={(e) => {
                        // The flex column can render wider than its size (it
                        // fills the box). Starting from its size would make
                        // the first pixels of a drag do nothing, so it takes
                        // its rendered width first.
                        if (column.id === flexId) {
                          const th = (e.currentTarget as HTMLElement).closest("th");
                          const rendered = Math.round(th?.getBoundingClientRect().width ?? 0);
                          if (rendered > header.getSize())
                            flushSync(() =>
                              table.setColumnSizing((old) => ({ ...old, [column.id]: rendered }))
                            );
                        }
                        header.getResizeHandler()(e);
                      }}
                      onReset={() => column.resetSize()}
                      onStep={(delta, handle) => {
                        // As a drag does: the flex column steps from the
                        // width it shows, not the smaller size it holds.
                        const rendered =
                          column.id === flexId
                            ? Math.round(handle.closest("th")?.getBoundingClientRect().width ?? 0)
                            : 0;
                        const from = Math.max(header.getSize(), rendered);
                        table.setColumnSizing((old) => ({
                          ...old,
                          [column.id]: Math.max(Math.min(from, MIN_COLUMN_WIDTH), from + delta),
                        }));
                      }}
                    />
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      </HeaderMenuContext.Provider>
      <TableBody>
        {loading ? (
          // Loading: a page of rows the real rows' size, each cell holding a
          // skeleton bar in a reveal-swap (the reveal's delayed fade-in and
          // pulse). The rows that replace them draw their own fading
          // skeleton (see the swap below).
          Array.from({ length: skeletonRows }, (_, i) => (
            <TableRow key={`row-${i}`} aria-hidden>
              {visible.map((column, c) => (
                <TableCell
                  key={column.id}
                  data-column-id={column.id}
                  className={cn("text-foreground", column.columnDef.meta?.className)}
                >
                  <span key="skeleton" className="reveal-swap">
                    {skeletonFor(column.id, i, c, shape.variant, sizeClasses.variant === "compact")}
                  </span>
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : rows.length > 0 ? (
          <>
          {drawn.map((row, at) => {
            // Its place among all the rows, drawn or not yet.
            const i = drawn.length === rows.length ? at : rows.indexOf(row);
            return (
            <DataTableBodyRow
              // Keyed by record, so state in a cell (an open row menu, a
              // consumer's own input, focus) stays with its row through a
              // sort, a search or a page turn.
              key={row.id}
              table={table}
              row={row}
              i={i}
              selected={row.getIsSelected()}
              pins={pins}
              menuOpen={menuOpen && menuRowId === row.id}
              someSelected={row.getIsSomeSelected()}
              expanded={row.getIsExpanded()}
              grouped={(rows[i + 1]?.depth ?? 0) > 0}
              expanderId={expanderId}
              onToggleExpand={stableToggle}
              columns={table.options.columns}
              layoutKey={layoutKey}
              onRowClick={onRowClick}
              rowsFocusable={rowsFocusable}
              editable={!!onCellEdit}
              sized={sized}
              alignTop={alignTop}
              swapping={swapping}
              compact={sizeClasses.variant === "compact"}
              shapeVariant={shape.variant}
            />
            );
          })}
          {pendingRows > 0 && rowHeight > 0 && (
            <tr aria-hidden data-row-spacer>
              <td colSpan={columnCount} style={{ height: pendingRows * rowHeight, padding: 0 }} />
            </tr>
          )}
          </>
        ) : (
          <TableEmpty
            columns={columnCount}
            rows={heldRows}
            title={empty?.title ?? "No results"}
            // With filters set, the way back is taking one off: unless you
            // say otherwise, the body says so and offers to clear them.
            description={empty?.description ?? (filterCount > 0 ? "Remove a filter to see more." : undefined)}
            action={
              empty?.action ??
              (filterCount > 0 ? (
                <Button variant="ghost" size="compact" onClick={() => table.resetColumnFilters()}>
                  {filterCount === 1 ? "Clear filter" : "Clear filters"}
                </Button>
              ) : undefined)
            }
          />
        )}
      </TableBody>
    </Table>
    </EditContext.Provider>
  );

  return (
    <>
      {/* The library's ScrollArea: a table wider than its box scrolls
          sideways under the system's thumb (4px, low contrast, widening on
          hover; native scrolling on touch screens), and both edges fade
          while there's more to that side. Filled, it scrolls both ways
          under a sticky header. Its root clips, so a height that eases
          never flashes a scrollbar. */}
      {pinnedLeft || pinnedRight ? (
        <style href="ff-data-table-pin" precedence="default">
          {PIN_CSS}
        </style>
      ) : null}
      <ScrollArea
        ref={setWrap}
        orientation={fill ? "both" : "horizontal"}
        // isolate: its own stacking context, so the selection's fade bands
        // (placeFadeBands) can sit behind the rows without leaving the box.
        data-ff-table=""
        data-no-row-hover={rowHoverOn ? undefined : ""}
        data-carry-box={boxPinned || undefined}
        data-carry-grip={gripPinned || undefined}
        className={cn("group/pin isolate w-full", fill && "group/scroll min-h-0 flex-1")}
        // Content fades while there's more to a side, at the line where it
        // meets the pinned columns (the box's own edge when none are):
        // scroll-fade-x's animated --sf-start / --sf-end, with the stops
        // moved in by the pinned widths. The pinned cells themselves never
        // fade.
        style={{ "--pin-l": `${pinWidths.l}px`, "--pin-r": `${pinWidths.r}px` } as CSSProperties}
        viewportClassName={cn(
          "scroll-fade-x",
          // No rubber-banding sideways: past either end the browser slides
          // the whole content, frozen columns included, while what is
          // drawn over them from the box (the hover and selection fills,
          // the fades) stays put, so they came apart for the bounce. It
          // also keeps a hard swipe from going back a page.
          "overscroll-x-none",
          // Up and down too where the rows scroll inside the box: the
          // sticky header and what rides the scroll came apart the same
          // way. Only then: a table that doesn't scroll up and down must
          // still hand the wheel on to the page.
          fill && "overscroll-y-none",
          (pinnedLeft || pinnedRight) &&
            "[mask-image:linear-gradient(to_right,#000_var(--pin-l),rgba(0,0,0,var(--sf-start))_var(--pin-l),#000_calc(var(--pin-l)+var(--scroll-fade-size)),#000_calc(100%-var(--pin-r)-var(--scroll-fade-size)),rgba(0,0,0,var(--sf-end))_calc(100%-var(--pin-r)),#000_calc(100%-var(--pin-r)))]! [-webkit-mask-image:linear-gradient(to_right,#000_var(--pin-l),rgba(0,0,0,var(--sf-start))_var(--pin-l),#000_calc(var(--pin-l)+var(--scroll-fade-size)),#000_calc(100%-var(--pin-r)-var(--scroll-fade-size)),rgba(0,0,0,var(--sf-end))_calc(100%-var(--pin-r)),#000_calc(100%-var(--pin-r)))]!"
        )}
      >
        {rowMenu ? (
          // Right-clicking a row (or Shift + F10 on a focused one) opens
          // its ⋯ menu's items at the pointer. The selection stays as it is.
          // The row stays named through the menu's exit, so its items don't
          // empty while it fades; only the row's lit state drops at once.
          <ContextMenu onOpenChange={setMenuOpen}>
            <ContextMenuTrigger
              className="contents"
              filter={(target) => !!target.closest("tbody tr[data-row-id]")}
              onContextMenu={(e) => {
                const tr = (e.target as Element).closest<HTMLElement>("tbody tr[data-row-id]");
                setMenuRowId(tr?.dataset.rowId ?? null);
              }}
              onKeyDown={(e) => {
                // Only the keys that open the menu: naming the row on every
                // key re-rendered the table with each arrow press.
                if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
                const tr = (e.target as Element).closest<HTMLElement>("tbody tr[data-row-id]");
                if (tr) setMenuRowId(tr.dataset.rowId ?? null);
              }}
            >
              {tableEl}
            </ContextMenuTrigger>
            <ContextMenuContent className="w-56">{menuRow && rowMenu(menuRow)}</ContextMenuContent>
          </ContextMenu>
        ) : (
          tableEl
        )}
      </ScrollArea>
      {wrapEl &&
        createPortal(
          // Cut off at the header's bottom: the scroll fade's mask thins the
          // header's last cell before a frozen column too, and a selected
          // row passing under it showed its band through that cell.
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden [clip-path:inset(var(--ff-head,0px)_0_0_0)]">
            <div className="ff-ride absolute inset-0">
            <div ref={fadeHostRef} />
            {/* The hovered row's band: one pair, moved with the highlight. */}
            <div ref={hoverFadeRef} data-row-hover="" className="absolute inset-x-0 top-0 opacity-0">
              <div
                className="ff-fade-l absolute inset-y-0 left-(--pin-l,0px) w-(--ff-fade,48px)"
                style={{ background: "linear-gradient(to right, var(--hover), transparent)" }}
              />
              <div
                className="ff-fade-r absolute inset-y-0 right-(--pin-r,0px) w-(--ff-fade,48px)"
                style={{ background: "linear-gradient(to left, var(--hover), transparent)" }}
              />
            </div>
            </div>
          </div>,
          wrapEl
        )}
      {wrapEl &&
        createPortal(
          // The row highlight over the frozen columns. Frozen cells are
          // opaque once content passes under them, so they hide the
          // gliding fill behind the table; a fill of their own could only
          // fade in place, row by row, while the rest of the row glided.
          // This one sits over them (a 4% tint, above the rows at z-10 and
          // under a raised editor at z-30), takes the highlight's place,
          // height and opacity each frame, and shows only while its side
          // is frozen over content (the pin's own 2px scroll range).
          <div aria-hidden className="pointer-events-none absolute inset-0 z-[11] overflow-hidden">
            {/* The box and grip the highlight carries over the frozen
                columns, first: the fills below draw over it as they draw
                over a row's own box, and the bottom fade covers it as it
                covers the row. Cut off at the header's bottom. */}
            <div data-pin-marker-band="" className="absolute inset-0 [clip-path:inset(var(--ff-head,0px)_0_0_0)]">
              <div className="ff-ride absolute inset-0">
                <div ref={pinMarkerRef} className="absolute inset-x-0 top-0 opacity-0">
                  <div
                    ref={setPinMarkerHost}
                    className="absolute inset-y-0 left-(--ff-inset-l,0px) w-[calc(var(--pin-l,0px)-var(--ff-inset-l,0px))] overflow-hidden"
                  />
                </div>
              </div>
            </div>
            {fill && (
              // Filled, the rows scroll inside the box: while there are more
              // under its bottom edge they fade into the page there, over a
              // hairline in the frozen edge's color, as the header's shows
              // once rows have passed under it. Over the frozen columns too.
              <div className="absolute inset-x-0 bottom-0 h-(--ff-fade,48px) opacity-0 transition-opacity duration-80 group-data-more-below/scroll:opacity-100">
                {/* eslint-disable-next-line no-restricted-syntax -- a mask would fade the selected rows' fills too, and those stay whole (below) */}
                <div className="absolute inset-0 bg-linear-to-t from-background to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-px bg-foreground/[0.08]" />
              </div>
            )}
            {fill && (
              // The selection and hover fills over that fade, between the
              // frozen columns (theirs are drawn above it already): only the
              // rows' content fades, a selected row keeps its fill. Masked
              // by the fade's own gradient, so the copy comes in as the fill
              // under the fade goes out and the two add up to one.
              <div className="absolute inset-0 opacity-0 transition-opacity duration-80 group-data-more-below/scroll:opacity-100 [clip-path:inset(0_var(--pin-r,0px)_0_var(--pin-l,0px))] [mask-image:linear-gradient(to_top,black,transparent)] [mask-position:bottom] [mask-repeat:no-repeat] [mask-size:100%_var(--ff-fade,48px)]">
                <div className="ff-ride absolute inset-0">
                  <div ref={bottomFillHostRef} />
                  <div ref={bottomHoverRef} data-row-hover="" className="absolute inset-x-0 top-0 bg-hover opacity-0" />
                </div>
              </div>
            )}
            {/* The selection, under the hover as it is behind the table:
                Table's own fills again, so a row selected between two
                others merges into them here as it does in the columns
                that scroll, and a run's rounded ends are the same ones.
                (A fill per frozen cell could only switch on.) */}
            <div className="ff-pinhover-l absolute bottom-0 left-(--ff-inset-l,0px) top-(--ff-head,0px) w-[calc(var(--pin-l,0px)-var(--ff-inset-l,0px))] overflow-hidden">
              <div className="ff-ride absolute inset-0">
                <div ref={setMirrorLeft} data-pin-mirror="left" className="absolute left-0 top-0 h-0" />
              </div>
            </div>
            <div className="ff-pinhover-r absolute bottom-0 right-(--ff-inset-r,0px) top-(--ff-head,0px) w-[calc(var(--pin-r,0px)-var(--ff-inset-r,0px))] overflow-hidden">
              <div className="ff-ride absolute inset-0">
                <div ref={setMirrorRight} data-pin-mirror="right" className="absolute left-0 top-0 h-0" />
              </div>
            </div>
            {/* Cut off at the header's bottom, which the rows scroll under. */}
            <div className="absolute inset-0 [clip-path:inset(var(--ff-head,0px)_0_0_0)]">
            <div className="ff-ride absolute inset-0">
            <div ref={pinHoverRef} data-row-hover="" className="absolute inset-x-0 top-0 opacity-0">
              <div
                className={cn(
                  "ff-pinhover-l absolute inset-y-0 left-(--ff-inset-l,0px) w-[calc(var(--pin-l,0px)-var(--ff-inset-l,0px))] bg-hover",
                  PIN_RADIUS.left[shape.variant]
                )}
              />
              <div
                className={cn(
                  "ff-pinhover-r absolute inset-y-0 right-(--ff-inset-r,0px) w-[calc(var(--pin-r,0px)-var(--ff-inset-r,0px))] bg-hover",
                  PIN_RADIUS.right[shape.variant]
                )}
              />
            </div>
            </div>
            </div>
          </div>,
          wrapEl
        )}
      {reorderShown && (
        <Dialog
          open={sortAsk}
          onOpenChange={(open) => {
            setSortAsk(open);
            if (!open) pendingMove.current = null;
          }}
        >
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>Remove sorting?</DialogTitle>
              <DialogDescription>
                Rows can only be moved while the table isn’t sorted.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button
                onClick={() => {
                  // The rows slide from their sorted places to their own,
                  // and a row that was dropped lands beside the row it
                  // was dropped on.
                  const move = pendingMove.current;
                  pendingMove.current = null;
                  captureLayout();
                  table.setSorting([]);
                  if (move) onRowReorder?.(move);
                  setSortAsk(false);
                }}
              >
                Remove sorting
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {rowGhost &&
        createPortal(
          <>
            {/* Over the page while a row is carried: the grabbing cursor
                everywhere, and no row lights under the pointer. A layer,
                not `cursor` on the root or `pointer-events` on the table:
                both are inherited, so setting them restyled every element
                under them at each end of the drag. */}
            <div aria-hidden className="fixed inset-0 z-[var(--z-popover,60)] cursor-grabbing" />
            <div
              ref={rowGhostRef}
              aria-hidden
              inert
              // The carried rows at 80%; each block of them draws its own
              // lifted surface (GHOST_BLOCK), so a gap between rows apart
              // stays clear.
              className="pointer-events-none fixed z-[var(--z-popover,60)] overflow-hidden opacity-80"
              style={{ top: rowGhost.top, left: rowGhost.left, width: rowGhost.width, height: rowGhost.height }}
            >
              <div data-row-ghost-row="" className="absolute inset-0" />
              {rowGhost.cut && (
                // Only where the copy can't show them all.
                <span
                  className={cn(
                    "absolute right-2 bottom-2 z-20 bg-foreground px-1.5 text-background tabular-nums",
                    sizeClasses.type.caption,
                    shape.variant === "sharp" ? "rounded-[1px]" : "rounded-full"
                  )}
                >
                  {rowGhost.count} rows
                </span>
              )}
            </div>
            <div
              ref={dropLineRef}
              aria-hidden
              className="pointer-events-none fixed z-[var(--z-popover,60)] hidden h-px bg-[var(--fluid-accent,#6B97FF)]"
            />
          </>,
          document.body
        )}
      {ghost &&
        createPortal(
          <>
            {/* Over the page while a column is carried, as for a row: the
                grabbing cursor everywhere, and nothing lights under it. */}
            <div aria-hidden className="fixed inset-0 z-[var(--z-popover,60)] cursor-grabbing" />
            <div
              ref={ghostRef}
              aria-hidden
              inert
              // The carried header at 80%, on the lifted surface a carried
              // row has (GHOST_BLOCK).
              className="pointer-events-none fixed z-[var(--z-popover,60)] overflow-hidden opacity-80"
              style={{ top: ghost.top, left: ghost.left, width: ghost.width, height: ghost.height }}
            >
              <div data-column-ghost="" className={cn(GHOST_BLOCK, "inset-y-0", shape.bg)} />
            </div>
            <div
              ref={columnLineRef}
              aria-hidden
              className="pointer-events-none fixed z-[var(--z-popover,60)] hidden w-px bg-[var(--fluid-accent,#6B97FF)]"
              style={{ top: ghost.top, height: ghost.column }}
            />
          </>,
          document.body
        )}
    </>
  );
}

interface ResizeHandleProps {
  label: string;
  width: number;
  resizing: boolean;
  onStart: (event: MouseEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>) => void;
  onReset: () => void;
  onStep: (delta: number, handle: HTMLElement) => void;
}

/** An 8px grab strip over the header's right edge, its full height, showing a 1px rule on
 *  hover, focus and drag. A separator, so keyboard users can size it too. */
function ResizeHandle({ label, width, resizing, onStart, onReset, onStep }: ResizeHandleProps) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-valuenow={Math.round(width)}
      aria-valuemin={MIN_COLUMN_WIDTH}
      tabIndex={0}
      data-resize-handle=""
      data-resizing={resizing || undefined}
      onMouseDown={onStart}
      onTouchStart={onStart}
      onDoubleClick={onReset}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        // Plain arrows only: Alt + arrow belongs to the header (it moves the
        // column), and ⌘ / Ctrl / Shift stay with the browser and the OS.
        if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        // Handled here, so the header's own keys don't see it too.
        e.stopPropagation();
        onStep(e.key === "ArrowLeft" ? -RESIZE_STEP : RESIZE_STEP, e.currentTarget);
      }}
      // Centered on the column's right edge, 4px to each side. The last
      // column's stays inside it, its line at the very edge: hanging 4px
      // past the table, it gave a table that fits its box 4px of sideways
      // scroll.
      className="group/resize absolute inset-y-0 -right-1 z-20 w-2 cursor-col-resize touch-none select-none outline-none in-[th:last-child]:right-0"
    >
      <span
        className={cn(
          // On a whole pixel, the last one of the column it sizes: centered
          // with a half-pixel shift, it was smeared across two.
          "absolute inset-y-0 left-[3px] w-px transition-colors duration-80",
          "in-[th:last-child]:left-auto in-[th:last-child]:right-0",
          "bg-transparent group-hover/resize:bg-[var(--fluid-accent,#6B97FF)] group-focus-visible/resize:bg-[var(--focus-ring,#6B97FF)] group-data-resizing/resize:bg-[var(--fluid-accent,#6B97FF)]"
        )}
      />
    </div>
  );
}

/** A header's icon and title. The 14px icon sits 4px before the title in
 *  the header's own muted color, so it labels without competing. */
/** A header's icon and title; a column squeezed narrower than its title
 *  ends the title in an ellipsis instead of cutting it at the edge. */
function HeaderLabel({ icon, title }: { icon?: IconComponent; title: ReactNode }) {
  if (!icon) return <span className="inline-block max-w-full truncate align-top">{title}</span>;
  return (
    <span className="inline-flex max-w-full items-center gap-1 align-top">
      <Icon14 icon={icon} />
      <span className="min-w-0 truncate">{title}</span>
    </span>
  );
}

function Icon14({ icon: Icon }: { icon: IconComponent }) {
  return <Icon size={14} aria-hidden className="shrink-0" />;
}

// ── DataTableColumnHeader ────────────────────────────────

interface DataTableColumnHeaderProps<TData, TValue> {
  column: Column<TData, TValue>;
  title: string;
  className?: string;
}

// The sort glyph swaps like every icon swap in the library: the arriving
// glyph rides the fast tier, the leaving one its exit, with a touch of blur.
const SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };
const HIDDEN = { opacity: 0, scale: 0.6, filter: "blur(4px)" };
const enter = { type: "tween" as const, duration: spring.fast.duration, ease: "easeOut" as const };
const leave = { type: "tween" as const, ...spring.fast.exit, ease: "easeIn" as const };

/** A column's header: its title, and a menu on click with what the column
 *  can do (sort either way, add a filter, move left or right, freeze the
 *  columns up to it). Shift-click still adds the column to the sort.
 *  Columns that can do none of it render the title alone. */
function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  "use no memo";
  const icons = useIcons();
  const alt = useIsMac() ? "\u2325" : "Alt";
  const shape = useShape();
  const Arrow = icons["arrow-up"];
  const ctx = useContext(HeaderMenuContext);
  const table = ctx?.table as TanStackTable<TData> | undefined;
  const [menuOpen, setMenuOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The table keeps this header pressed while its menu is open.
  const reportOpen = ctx?.onMenuOpenChange;
  const columnId = column.id;
  useEffect(() => {
    if (!menuOpen || !reportOpen) return;
    reportOpen(columnId, true);
    return () => reportOpen(columnId, false);
  }, [menuOpen, reportOpen, columnId]);

  const icon = column.columnDef.meta?.icon;
  const col = column as unknown as Column<TData, unknown>;
  const canSort = column.getCanSort();
  const canFilter = !!table && (table as Partial<DataTableExtras>).canOpenFilter?.() && column.getCanFilter();
  // Moving follows the table's reorderColumns; the neighbors are the
  // visible columns that move too.
  const movable = !!table && !!ctx?.reorder && canReorder(col);
  const order = movable ? table!.getVisibleLeafColumns().filter(canReorder).map((c) => c.id) : [];
  const at = order.indexOf(column.id);
  const canPin = !!table && column.getCanPin() && column.getIsPinned() !== "right";
  const leftPins = table?.getState().columnPinning.left ?? [];
  const frozenHere = leftPins[leftPins.length - 1] === column.id;
  const hasMenu = !!table && (canSort || canFilter || movable || canPin);

  const sorted = column.getIsSorted();
  const label = (
    <>
      {icon && <Icon14 icon={icon} />}
      {/* Ends in an ellipsis when the column is squeezed narrower. */}
      <span className="min-w-0 truncate">{title}</span>
    </>
  );
  if (!hasMenu && !canSort)
    return (
      <span className={className}>
        <HeaderLabel icon={icon} title={title} />
      </span>
    );

  const move = (place: "before" | "after") => {
    const refId = order[place === "before" ? at - 1 : at + 1];
    if (!table || !refId) return;
    (table as Partial<DataTableExtras>).captureLayout?.();
    moveColumn(table, column.id, refId, place);
  };
  const freeze = () => {
    if (!table) return;
    (table as Partial<DataTableExtras>).captureLayout?.();
    if (frozenHere) {
      // Unfreeze: the selection boxes stay put, the rest scroll.
      table.setColumnPinning((old) => ({
        ...old,
        left: LEADING_COLUMNS.includes(column.id) ? [] : (old.left ?? []).filter((id) => LEADING_COLUMNS.includes(id)),
      }));
      return;
    }
    const right = new Set(table.getState().columnPinning.right ?? []);
    const ids = table.getVisibleLeafColumns().map((c) => c.id).filter((id) => !right.has(id));
    table.setColumnPinning((old) => ({ ...old, left: ids.slice(0, ids.indexOf(column.id) + 1) }));
  };

  const items: { label: string; icon?: IconComponent; onSelect: () => void; disabled?: boolean; shortcut?: string[] }[] = [];
  if (canSort) {
    items.push(
      { label: "Sort ascending", icon: icons["arrow-up"], onSelect: () => column.toggleSorting(false) },
      { label: "Sort descending", icon: icons["arrow-down"], onSelect: () => column.toggleSorting(true) }
    );
    if (sorted) items.push({ label: "Clear sort", icon: icons.x, onSelect: () => column.clearSorting() });
  }
  if (canFilter) items.push({ label: "Filter", icon: icons.filter, onSelect: () => (table as Partial<DataTableExtras>).openFilter?.(column.id) });
  if (movable) {
    items.push(
      // The keys that do the same from the focused header.
      { label: "Move left", icon: icons["arrow-left"], onSelect: () => move("before"), disabled: at <= 0, shortcut: [alt, "\u2190"] },
      { label: "Move right", icon: icons["arrow-right"], onSelect: () => move("after"), disabled: at === -1 || at >= order.length - 1, shortcut: [alt, "\u2192"] }
    );
  }
  if (canPin) items.push({ label: frozenHere ? "Unfreeze columns" : "Freeze up to here", icon: icons["panel-left"], onSelect: freeze });

  const button = (
    <button
      ref={buttonRef}
      type="button"
      aria-haspopup={hasMenu ? "menu" : undefined}
      aria-expanded={hasMenu ? menuOpen : undefined}
      onClick={(e) => {
        // Shift-click adds the column to the sort, as before; a plain click
        // opens the column's menu.
        if (e.shiftKey && canSort) column.toggleSorting(undefined, true);
        else if (hasMenu) setMenuOpen(true);
        else column.toggleSorting();
      }}
      className={cn(
        "group/sort inline-flex max-w-full cursor-pointer items-center gap-1 rounded-[4px] align-top outline-none transition-colors duration-80",
        // The sorted column reads at full contrast, its icon and label with
        // the arrow, so the sort shows from across the table.
        (sorted || menuOpen) && "text-foreground",
        // Keyboard focus rings the whole header cell, the area its hover
        // fill covers, not the label alone: the ring is drawn from the cell
        // (the nearest positioned box), clear of the header's bottom line.
        "after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:bottom-px after:hidden after:border after:border-[color:var(--focus-ring,#6B97FF)] focus-visible:after:block",
        shape.variant === "pill" ? "after:rounded-[20px]" : shape.variant === "sharp" ? "after:rounded-[1px]" : "after:rounded-lg",
        className
      )}
    >
      {label}
      {canSort && (
        // A 14px cell, empty until the column is sorted, so the label never
        // shifts and the column's width already holds the arrow. The arrow
        // turns over for descending instead of swapping glyphs.
        <span aria-hidden className="grid size-3.5 shrink-0 text-foreground">
          <motion.span
            className="col-start-1 row-start-1 flex"
            initial={false}
            animate={sorted ? { ...SHOWN, rotate: sorted === "desc" ? 180 : 0 } : { ...HIDDEN, rotate: 0 }}
            transition={sorted ? { ...enter, rotate: spring.moderate } : leave}
          >
            <Arrow size={14} />
          </motion.span>
        </span>
      )}
    </button>
  );
  if (!hasMenu) return button;

  return (
    <>
      {button}
      {/* The menu opens from the whole header cell: a hidden trigger over
          it that never takes the pointer, so a press can still start a
          column drag and only a click opens the menu. */}
      <DropdownMenu
        open={menuOpen}
        onOpenChange={(next) => {
          setMenuOpen(next);
          // Focus returns to the header rather than the hidden trigger,
          // unless it already went somewhere (a field, a filter chip).
          if (!next)
            requestAnimationFrame(() => {
              const active = document.activeElement;
              if (!active || active === document.body || active.getAttribute("aria-hidden") === "true")
                buttonRef.current?.focus({ preventScroll: true });
            });
        }}
      >
        <DropdownTrigger
          render={
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-0"
            />
          }
        />
        {/* 208px whatever the column's width: a menu is as wide as its
            trigger at least, and this one's trigger is the whole header
            cell, so a wide column stretched it across the table. */}
        <DropdownContent align="start" sideOffset={2} className="w-52 min-w-0">
          {items.map((item, i) => (
            <MenuItem
              key={item.label}
              index={i}
              icon={item.icon}
              label={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              shortcut={item.shortcut}
            />
          ))}
        </DropdownContent>
      </DropdownMenu>
    </>
  );
}

// ── Selection column ─────────────────────────────────────

// The row a range starts from, per table. Keyed by the table's getState
// function, the one object the table keeps for its whole life (the view
// useDataTable hands out is new on every change).
const selectionAnchors = new WeakMap<object, string>();
// Told when a drag down the boxes starts and ends, per table (same key):
// the selection fill follows the pointer on the fast spring meanwhile.
const dragSelectListeners = new WeakMap<object, (on: boolean) => void>();

/** Scrolls a row into view vertically, by as little as it takes, in its
 *  nearest scrolling box (a filled table's viewport, a panel) or the page.
 *  `topInset` keeps it clear of a sticky header. Measured by hand rather
 *  than scrollIntoView, which would also slide a wide table sideways. */
function revealRow(row: HTMLElement, topInset: number) {
  let box: HTMLElement | null = row.parentElement;
  while (box && box !== document.body && box !== document.documentElement) {
    const overflow = getComputedStyle(box).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && box.scrollHeight > box.clientHeight) break;
    box = box.parentElement;
  }
  const r = row.getBoundingClientRect();
  if (box && box !== document.body && box !== document.documentElement) {
    const b = box.getBoundingClientRect();
    const top = b.top + topInset;
    if (r.top < top) box.scrollTop -= top - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
    return;
  }
  if (r.top < 0) window.scrollBy(0, r.top);
  else if (r.bottom > window.innerHeight) window.scrollBy(0, r.bottom - window.innerHeight);
}

/** Selects (or clears) every row on the page from one row to another. */
function selectRange<TData>(table: TanStackTable<TData>, fromId: string, toId: string, value: boolean) {
  const ids = table.getRowModel().rows.map((row) => row.id);
  const a = ids.indexOf(fromId);
  const b = ids.indexOf(toId);
  if (a === -1 || b === -1) return;
  const range = ids.slice(Math.min(a, b), Math.max(a, b) + 1);
  table.setRowSelection((old) => {
    const next = { ...old };
    for (const id of range) {
      if (value) next[id] = true;
      else delete next[id];
    }
    return next;
  });
}

/** Drag down the boxes to select (or clear) a run of rows. The row pressed
 *  sets the direction: start on an empty box and the drag checks every row
 *  it covers, start on a checked one and it clears them. It covers a range
 *  from that row to the row under the pointer, not a trail: back off a row
 *  and it returns to how it was before the press. Near the scroll box's
 *  top or bottom edge, the box scrolls and the range follows. Escape (or a
 *  cancelled pointer) puts the whole selection back. The pressed row
 *  flips on the press, not the click, so the box answers at once; a press
 *  that never leaves its row is the click. At most one selection update a
 *  frame: a fast pointer crossing rows faster than the table renders
 *  lands on the latest range instead of queueing every row on the way. */
function startDragSelect<TData>(e: PointerEvent<HTMLElement>, table: TanStackTable<TData>, row: Row<TData>) {
  if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !row.getCanSelect()) return;
  const hit = e.currentTarget;
  const tbody = hit.closest("tbody");
  if (!tbody) return;
  const trs = () => Array.from(tbody.querySelectorAll<HTMLElement>(":scope > tr[data-row-id]"));
  const startIndex = trs().findIndex((tr) => tr.dataset.rowId === row.id);
  if (startIndex === -1) return;

  const value = !row.getIsSelected();
  const snapshot = table.getState().rowSelection;
  const pointerId = e.pointerId;
  const slop = e.pointerType === "touch" ? 10 : 2;
  const startY = e.clientY;
  let y = e.clientY;
  let current = startIndex;
  let applied = -1;
  let gate = 0;
  let dragging = false;
  let frame = 0;
  let last = 0;

  // The nearest box that scrolls vertically, else the page.
  let box: HTMLElement | null = tbody.parentElement;
  while (box && box !== document.body && box !== document.documentElement) {
    const overflow = getComputedStyle(box).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && box.scrollHeight > box.clientHeight) break;
    box = box.parentElement;
  }
  const scroller = box && box !== document.body && box !== document.documentElement ? box : null;
  const head = tbody.parentElement?.querySelector("thead");

  const apply = (to: number) => {
    const list = trs();
    const lo = Math.min(startIndex, to);
    const hi = Math.max(startIndex, to);
    const next = { ...snapshot };
    for (let i = lo; i <= hi; i++) {
      const id = list[i]?.dataset.rowId;
      if (!id) continue;
      const r = table.getRow(id, true);
      if (!r?.getCanSelect()) continue;
      if (value) next[id] = true;
      else delete next[id];
    }
    applied = to;
    table.setRowSelection(() => next);
  };
  // The first change goes out at once; any more in the same frame wait
  // for it, and only the latest one is drawn.
  const request = () => {
    if (gate || current === applied) return;
    apply(current);
    gate = requestAnimationFrame(() => {
      gate = 0;
      request();
    });
  };

  /** The row under the pointer's height, clamped to the first and last. */
  const indexAt = (clientY: number) => {
    const list = trs();
    for (let i = 0; i < list.length; i++) {
      if (clientY < list[i].getBoundingClientRect().bottom) return i;
    }
    return list.length - 1;
  };

  const track = () => {
    const index = indexAt(y);
    if (!dragging) {
      if (index === startIndex || Math.abs(y - startY) < slop) return;
      dragging = true;
      document.getSelection()?.removeAllRanges();
      dragSelectListeners.get(table.getState)?.(true);
    }
    if (index === current) return;
    current = index;
    request();
  };

  // Scrolls toward an edge the pointer is near and has moved toward:
  // depth² × 14px a frame at 60Hz, faster the deeper into the 48px zone.
  const ZONE = 48;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = last ? Math.min(now - last, 50) / (1000 / 60) : 1;
    last = now;
    if (!dragging) return;
    const rect = scroller?.getBoundingClientRect();
    let top = rect ? rect.top : 0;
    const bottom = rect ? rect.bottom : window.innerHeight;
    // Clear of a header stuck to the box's top.
    const headBottom = head?.getBoundingClientRect().bottom;
    if (headBottom !== undefined && headBottom > top && headBottom < top + ZONE * 2) top = headBottom;
    let step = 0;
    if (y > bottom - ZONE && y > startY + slop) {
      const depth = Math.min(1, (y - (bottom - ZONE)) / ZONE);
      step = Math.max(1, depth * depth * 14);
    } else if (y < top + ZONE && y < startY - slop) {
      const depth = Math.min(1, (top + ZONE - y) / ZONE);
      step = -Math.max(1, depth * depth * 14);
    }
    if (!step) return;
    if (scroller) scroller.scrollTop += step * dt;
    else window.scrollBy(0, step * dt);
  };

  const onMove = (ev: globalThis.PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    y = ev.clientY;
    track();
  };
  // Scrolling (by the edge or the wheel) moves rows under a still pointer.
  const onScroll = () => track();
  const onKey = (ev: globalThis.KeyboardEvent) => {
    if (ev.key !== "Escape" || !dragging) return;
    // Not the table's Escape (clear all) nor a dialog's around it.
    ev.preventDefault();
    ev.stopPropagation();
    cancel();
  };
  const noSelect = (ev: Event) => ev.preventDefault();
  // The click the press ends in (if the browser sends one) would toggle
  // the pressed row again: the press already did. Gone after that click or the next press, so it
  // never eats a later one, whenever the timer gets to run.
  const swallowClick = (ev: globalThis.MouseEvent) => {
    if (ev.detail === 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    unswallow();
  };
  const unswallow = () => {
    window.removeEventListener("click", swallowClick, true);
    window.removeEventListener("pointerdown", unswallow, true);
  };

  const cleanup = () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(gate);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("blur", cancel);
    window.removeEventListener("keydown", onKey, true);
    (scroller ?? window).removeEventListener("scroll", onScroll);
    document.removeEventListener("selectstart", noSelect);
    delete tbody.dataset.dragSelect;
  };
  const end = (keep: boolean) => {
    cleanup();
    if (!keep) table.setRowSelection(() => snapshot);
    else {
      // Whatever the last frame held back.
      if (current !== applied) apply(current);
      selectionAnchors.set(table.getState, trs()[current]?.dataset.rowId ?? row.id);
    }
    if (dragging) dragSelectListeners.get(table.getState)?.(false);
    window.addEventListener("click", swallowClick, true);
    window.addEventListener("pointerdown", unswallow, true);
    setTimeout(unswallow);
  };
  function onUp(ev: globalThis.PointerEvent) {
    if (ev.pointerId === pointerId) end(true);
  }
  function onCancel(ev: globalThis.PointerEvent) {
    if (ev.pointerId === pointerId) end(false);
  }
  function cancel() {
    end(false);
  }

  // A touch would otherwise hand the pointer to the browser's scrolling.
  hit.releasePointerCapture?.(pointerId);
  tbody.dataset.dragSelect = "";
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  window.addEventListener("blur", cancel);
  window.addEventListener("keydown", onKey, true);
  (scroller ?? window).addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("selectstart", noSelect);
  frame = requestAnimationFrame(tick);
  // The pressed row answers now; its click is swallowed on release.
  apply(startIndex);
}

/** The whole selection cell is the box's hit area: padding included, from
 *  the row's top rule to its bottom one. It cancels the cell's padding with
 *  negative margins and puts it back as its own, so the row keeps its size.
 *  `group/field` lets the box darken its border while the area is hovered,
 *  as it does inside a Field. */
interface SelectHitProps extends HTMLAttributes<HTMLSpanElement> {
  disabled?: boolean;
  onToggle: () => void;
  /** A press in the cell, apart from any handed down by a Tooltip. */
  onPress?: (e: PointerEvent<HTMLSpanElement>) => void;
}

// forwardRef and a props spread, so it can be a Tooltip's trigger: the
// tooltip hands its hover and focus handlers and its ref through here.
const SelectHit = forwardRef<HTMLSpanElement, SelectHitProps>(
  ({ disabled, onToggle, onPress, onClick, onPointerDown, className, children, ...props }, ref) => (
    <span
      ref={ref}
      data-select-hit=""
      {...props}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (!disabled) onPress?.(e);
      }}
      onClick={(e) => {
        onClick?.(e);
        // The box handles its own clicks; this catches the rest of the cell.
        // A handler above that took the click (a range) prevents it.
        if (disabled || e.defaultPrevented || (e.target as Element).closest("[role=checkbox]"))
          return;
        onToggle();
      }}
      className={cn(
        "group/field -mx-2 my-[calc(-1*var(--table-cell-py))] flex select-none px-2 py-(--table-cell-py)",
        !disabled && "cursor-pointer",
        className
      )}
    >
      {/* The box is shorter than the line box, so it sits in a 1lh cell to
          keep the row on the ladder. */}
      <span className="flex h-[1lh] items-center">{children}</span>
    </span>
  )
);
SelectHit.displayName = "SelectHit";

/** A Tooltip that opens for the pointer only. Arrow keys step focus from
 *  box to box down the rows, and a bubble on each one they land on (with
 *  the pointer still resting on the box above) read as two tooltips. */
function PointerTooltip({ children, ...props }: ComponentProps<typeof Tooltip>) {
  const [hovered, setHovered] = useState(false);
  return (
    <Tooltip {...props} forceOpen={hovered ? props.forceOpen : false}>
      {cloneElement(children as ReactElement<HTMLAttributes<HTMLElement>>, {
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => setHovered(false),
      })}
    </Tooltip>
  );
}

/** A hidden box that gets checked (select all, a range) shows up already
 *  checked: its border doesn't fade out while the box fades in, which
 *  flashed an empty outline on every row at once. The row under the
 *  pointer or holding focus keeps the Checkbox's own border fade. Nor
 *  does a box fade in or out on a selection change (Table marks the
 *  frame, `data-snap-rules`): a fade per row put every box on a layer of
 *  its own while its check drew, and on a real GPU the checks came and
 *  went a few rows at a time. Switched at once, they change together,
 *  with the fill. */
const SELECT_SNAP =
  "group-[:not(:hover,:focus-within)]/row:[&_[role=checkbox]]:duration-0 group-data-snap-rules/table:duration-0";

// The selection bar, out of sight: 8px under its place, a little smaller.
const BAR_SHOWN = { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" };
const BAR_HIDDEN = { opacity: 0, y: 8, scale: 0.96, filter: "blur(4px)" };

// A digit on its way in or out: half a line up or down, by which way the
// count went.
const DIGIT = {
  enter: (dir: number) => ({ y: `${dir * 0.5}em`, opacity: 0, filter: "blur(2px)" }),
  shown: { y: "0em", opacity: 1, filter: "blur(0px)" },
  exit: (dir: number) => ({ y: `${dir * -0.5}em`, opacity: 0, filter: "blur(2px)" }),
};

/** A count whose digits roll when it changes: the ones that changed slide
 *  out and the new ones in, upward as the count grows and downward as it
 *  shrinks, and its box springs to the new width (9 to 10), so what
 *  follows glides. Use inside `tabular-nums`. Purely visual: give the
 *  number to screen readers some other way. */
function RollingCount({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  // Which way it went, kept from the last change.
  const [last, setLast] = useState(value);
  const [dir, setDir] = useState(1);
  if (value !== last) {
    setDir(value > last ? 1 : -1);
    setLast(value);
  }
  const text = String(value);
  const boxRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const width = useRef<number | null>(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    const next = inner.offsetWidth;
    const from = width.current;
    width.current = next;
    if (from === null || from === next || reduceMotion) return;
    // Measured, never "auto"; set before paint so the first frame holds
    // the old width.
    box.style.width = `${from}px`;
    const run = animate(box, { width: [from, next] }, spring.moderate);
    run.then(() => {
      box.style.width = "";
    });
    return () => run.stop();
  }, [text.length, reduceMotion]);
  return (
    <span ref={boxRef} className="inline-flex justify-end align-bottom">
      <span ref={innerRef} className="inline-flex">
        {text.split("").map((char, i) => (
          // Keyed from the right: the units stay the units when a digit
          // is added in front.
          <span key={text.length - i} className="relative inline-flex">
            <AnimatePresence initial={false} mode="popLayout" custom={dir}>
              <motion.span
                key={char}
                custom={dir}
                variants={DIGIT}
                initial={reduceMotion ? false : "enter"}
                animate="shown"
                exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : "exit"}
                transition={spring.moderate}
                className="inline-block"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
      </span>
    </span>
  );
}

// What a row shows under the pointer (its box, its handle) follows the
// row's highlight (`is-active`), not `:hover`: the highlight moves to the
// row under the pointer as the table scrolls, while the browser updates
// `:hover` only once the pointer moves again, which left the box and the
// handle on the row that had scrolled away. The header row has no
// highlight of its own, so its box still follows `:hover`.
/** One block of rows in the drag's copy: the page background under the
 *  rows and the --active fill over them. */
const GHOST_BLOCK =
  "absolute inset-x-0 overflow-hidden bg-background after:pointer-events-none after:absolute after:inset-0 after:z-10 after:bg-active";

/** A selection box shows only where it's wanted: on the row under the
 *  pointer or holding focus, on a checked (or, in the header, partly
 *  checked) box, and always on touch screens, which have no hover. A
 *  selection doesn't bring the rest up. The cell still takes the click
 *  while the box is hidden. */
const SELECT_REVEAL =
  `opacity-0 transition-opacity duration-80 group-[.is-active]/row:opacity-100 in-[thead]:group-hover/row:opacity-100 group-focus-within/row:opacity-100 has-[[aria-checked=true],[aria-checked=mixed]]:opacity-100 [@media(hover:none)]:opacity-100 ${SELECT_SNAP}`;
/** A row's empty box is the one the highlight carries (SelectMarker), so
 *  its own stays hidden under the pointer's row: one box glides down the
 *  rows instead of each row's fading in and out. The row's own shows where
 *  it says more than the carried one: checked or partly checked, under the
 *  pointer itself or on the row holding keyboard focus (the darker hover
 *  border) while the highlight is on that row: once the pointer takes the
 *  highlight to another row, the focused row's box goes with it rather
 *  than staying behind as a second box. Also on touch screens, and in a
 *  frozen column (`--ff-frozen`) that nothing is carried over: a frozen
 *  cell is opaque and covers the highlight's box, so DataTable carries it
 *  over the frozen columns instead (PinnedMarkers) and turns this off. */
const SELECT_REVEAL_CARRIED =
  `opacity-0 transition-opacity duration-80 group-[.is-active]/row:opacity-(--ff-frozen,0) hover:opacity-100! group-[.is-active:focus-visible]/row:opacity-100 group-[.is-active:has(:focus-visible)]/row:opacity-100 has-[[aria-checked=true],[aria-checked=mixed]]:opacity-100 [@media(hover:none)]:opacity-100 ${SELECT_SNAP}`;

/** The empty selection box the row highlight carries: the Checkbox's own
 *  box at rest, in the place a row's box sits (8px in, centered on the
 *  first line). `shown` is off on a row that draws its own (checked) or
 *  has none to offer (it can't be selected). */
function SelectMarker({ shown, left, top }: { shown: boolean; left: number; top: boolean }) {
  const compact = useSize().variant === "compact";
  const sharp = useShape().variant === "sharp";
  return (
    <span
      aria-hidden
      className={cn(
        "absolute flex items-center transition-opacity duration-80 group-data-own-box/carry:opacity-0 [@media(hover:none)]:hidden",
        // Where the row's own box sits: on the first line of a row that
        // reads from the top, else in the middle of the row, whatever its
        // height (a fixed 36px slot sat 2px high in a 40px row).
        top ? (compact ? "top-0 h-7" : "top-0 h-9") : "inset-y-0",
        !shown && "opacity-0"
      )}
      style={{ left }}
    >
      <span
        className={cn(
          "border-[1.5px] border-solid border-border",
          compact ? "size-[14px]" : "size-4",
          sharp ? "rounded-none" : compact ? "rounded-[4px]" : "rounded-[5px]"
        )}
      />
    </span>
  );
}

/** The carried box and grip over frozen columns. They draw over the row's
 *  own, so each steps aside wherever the row shows its own instead (the
 *  darker border or grip): the pointer on the box or the grip, or keyboard
 *  focus in the row. Read from the DOM on pointer and focus events, never
 *  from state: those fire far more often than the highlight moves. */
function PinnedMarkers({ index, wrap, children }: { index: number; wrap: HTMLElement | null; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !wrap) return;
    const update = () => {
      const tr = wrap.querySelector<HTMLElement>(`tbody tr[data-fluid-hover-index="${index}"]`);
      const focused = !!tr && (tr.matches(":focus-visible") || !!tr.querySelector(":focus-visible"));
      el.toggleAttribute("data-own-box", focused || !!tr?.querySelector("[data-select-hit]:hover"));
      el.toggleAttribute("data-own-grip", !!tr?.querySelector("[data-row-handle]:hover"));
    };
    update();
    // On focusout the focus has already left (and lands with focusin).
    const events = ["pointerover", "pointerout", "focusin", "focusout"] as const;
    events.forEach((type) => wrap.addEventListener(type, update));
    return () => events.forEach((type) => wrap.removeEventListener(type, update));
  }, [index, wrap]);
  return (
    <span ref={ref} className="group/carry absolute inset-0">
      {children}
    </span>
  );
}

// The row handles' column: 4px, then the 16px handle.
const HANDLE_WIDTH = 20;

/** The grip the row highlight carries, where a row's handle sits. */
function HandleMarker({ shown, top }: { shown: boolean; top: boolean }) {
  const compact = useSize().variant === "compact";
  const Grip = useIcons()["grip-vertical"];
  return (
    <span
      aria-hidden
      className={cn(
        "absolute left-1 flex w-4 items-center justify-center text-muted-foreground transition-opacity duration-80 group-data-own-grip/carry:opacity-0 [@media(hover:none)]:hidden",
        // As SelectMarker: the first line, or the row's middle.
        top ? (compact ? "top-0 h-7" : "top-0 h-9") : "inset-y-0",
        !shown && "opacity-0"
      )}
    >
      <Grip size={compact ? 14 : 16} strokeWidth={1.5} />
    </span>
  );
}

/** A row's handle: press and drag to move the row. Like the row's empty
 *  box, the grip you see on the pointer's row is the one the highlight
 *  carries; this one shows under the pointer itself (darker), on touch
 *  screens, and while its column is pinned over scrolling content. It is
 *  there only while rows can move (DataTable marks the table). */
function RowHandle() {
  const compact = useSize().variant === "compact";
  const Grip = useIcons()["grip-vertical"];
  const mac = useIsMac();
  return (
    <Tooltip
      // Over the row above: the pointer passes through to it.
      hoverable={false}
      side="top"
      content="Drag to move"
      shortcut={[mac ? "\u2325" : "Alt", "\u2191", "\u2193"]}
    >
    <button
      type="button"
      tabIndex={-1}
      data-row-handle=""
      aria-label="Drag to move row"
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
      className={cn(
        "-my-(--table-cell-py) hidden h-[calc(1lh+2*var(--table-cell-py))] w-4 cursor-grab touch-none items-center justify-center text-foreground outline-none select-none [[data-row-reorder]_&]:flex",
        "opacity-0 transition-opacity duration-80 group-[.is-active]/row:opacity-(--ff-frozen,0) hover:opacity-100! [@media(hover:none)]:opacity-100"
      )}
    >
      <Grip size={compact ? 14 : 16} strokeWidth={1.5} />
    </button>
    </Tooltip>
  );
}

/** A ready-made first column of handles to drag rows by, before
 *  `selectColumn()` when there is one. Rows move once the table has
 *  `onRowReorder`; sub-rows travel with their parent and have no handle
 *  of their own. */
function rowHandleColumn<TData>(): ColumnDef<TData> {
  return {
    id: "drag",
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: HANDLE_WIDTH,
    // Like the boxes' column: shrunk to its handle, no rule under it.
    meta: { className: "w-0 pl-1 pr-0 border-b-transparent!" },
    cell: ({ row }) => (row.depth === 0 ? <RowHandle /> : null),
  };
}

/** The selectable rows the search leaves, sub-rows included, on every page. */
function selectableRows<TData>(table: TanStackTable<TData>) {
  return table.getFilteredRowModel().flatRows.filter((r) => r.getCanSelect());
}

/** The selected rows, each counted once at its highest selected level: a
 *  selected parent stands for its sub-rows, and a sub-row picked on its own
 *  counts for itself (a row model's `rows` holds top-level rows only). */
function selectedRows<TData>(model: { flatRows: Row<TData>[] }) {
  return model.flatRows.filter((row) => !row.getParentRows().some((parent) => parent.getIsSelected()));
}

/** One state update for the whole result, whatever its size. */
function selectAllRows<TData>(table: TanStackTable<TData>, value: boolean) {
  const rows = selectableRows(table);
  table.setRowSelection((prev) => {
    const next = { ...prev };
    for (const r of rows) {
      if (value) next[r.id] = true;
      else delete next[r.id];
    }
    return next;
  });
}

/** A ready-made first column of checkboxes: one per row, and a header box
 *  that selects every row the search leaves, on every page (a dash while
 *  only some are). Each
 *  box answers a click anywhere in its cell. Put it first in your
 *  `columns`. */
function selectColumn<TData>(): ColumnDef<TData> {
  return {
    id: "select",
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    // 8px before the 16px box, so its focus ring never meets the row's edge
    // (or the scroll box's clip), and 4px after it; the next column's 8px
    // left padding makes 12px from box to text.
    size: 28,
    // w-0 shrinks the column to the box and its padding. The row
    // dividers start after it: its cells draw theirs transparent, so no
    // line runs above or below a box.
    meta: { className: "w-0 pl-2 pr-1 border-b-transparent!" },
    header: ({ table }) => {
      // Every row the search leaves, on every page: a page is a view, not
      // a scope, so "all" means the whole result.
      const rows = selectableRows(table);
      const all = rows.length > 0 && rows.every((r) => r.getIsSelected());
      const some = !all && rows.some((r) => r.getIsSelected());
      // Counted so "all" never reads as more (or fewer) than it is: the
      // top-level rows, the number the footer shows.
      const count = table.getFilteredRowModel().rows.filter((r) => r.getCanSelect()).length;
      return (
        // The tooltip names what the next click does: a dash selects the
        // rest, a check clears it. Its trigger is the hit area, not the
        // box, so it works whichever primitive the box is built on. For the
        // pointer only, as the rows' boxes: focused again after Escape
        // clears a selection, it opened with the pointer far away.
        <PointerTooltip content={`${all ? "Unselect" : "Select"} all ${count}`} side="top" hoverable={false}>
          <SelectHit className={SELECT_REVEAL} onToggle={() => selectAllRows(table, !all)}>
            <Checkbox
              aria-label="Select all rows"
              checked={all}
              indeterminate={some}
              onCheckedChange={(checked) => selectAllRows(table, checked)}
              // Enter selects too, as Space does: tabbed to, the box is the
              // header's one control, and Enter there did nothing.
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.repeat) return;
                e.preventDefault();
                e.stopPropagation();
                selectAllRows(table, !all);
              }}
            />
          </SelectHit>
        </PointerTooltip>
      );
    },
    cell: ({ row, table }) => (
      // Names the next click, with the key that does the same from the row.
      <PointerTooltip
        // Over the row above: the pointer passes through to it.
        hoverable={false}
        side="top"
        content={row.getIsSelected() ? "Unselect" : "Select"}
        shortcut="X"
      >
      <SelectHit
        // A row that can't be selected shows its dimmed box the old way:
        // the highlight carries none for it.
        className={row.getCanSelect() ? SELECT_REVEAL_CARRIED : SELECT_REVEAL}
        disabled={!row.getCanSelect()}
        onToggle={() => row.toggleSelected()}
        // Press and drag down the boxes to select or clear a run of rows.
        onPress={(e) => startDragSelect(e, table, row)}
        // A touch on the box drags; the rest of the row still scrolls.
        style={{ touchAction: "none" }}
        // Shift-click selects (or clears) every row from the last one
        // clicked to this one, to match this row's new state.
        onClick={(e) => {
          const anchor = selectionAnchors.get(table.getState);
          // A range needs its anchor on this page; otherwise the click is a
          // plain toggle (and becomes the new anchor).
          const onPage =
            !!anchor && table.getRowModel().rows.some((r) => r.id === anchor);
          if (e.shiftKey && anchor && onPage && anchor !== row.id) {
            e.preventDefault();
            selectRange(table, anchor, row.id, !row.getIsSelected());
          }
          selectionAnchors.set(table.getState, row.id);
        }}
      >
        <Checkbox
          aria-label="Select row"
          checked={row.getIsSelected()}
          // Some of its sub-rows picked, not all: the dash.
          indeterminate={!row.getIsSelected() && row.getIsSomeSelected()}
          disabled={!row.getCanSelect()}
          onCheckedChange={(checked) => row.toggleSelected(checked)}
        />
      </SelectHit>
      </PointerTooltip>
    ),
  };
}


// ── Sub-rows ─────────────────────────────────────────────

// A row whose right-click menu is open holds the hover fill in its own
// cells, rounded at its ends like the highlight. A frozen cell's own page
// color covers its fill, so its backdrop draws the fill instead, over the
// page color.
const MENU_PIN = "[&_[data-pin-bg]]:bg-[image:linear-gradient(var(--hover),var(--hover))]";
const MENU_ROW = {
  rounded: `[&>td]:bg-hover [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg ${MENU_PIN}`,
  pill: `[&>td]:bg-hover [&>td:first-child]:rounded-l-[20px] [&>td:last-child]:rounded-r-[20px] ${MENU_PIN}`,
  sharp: `[&>td]:bg-hover [&>td:first-child]:rounded-l-[1px] [&>td:last-child]:rounded-r-[1px] ${MENU_PIN}`,
} as const;

/** How many rows that weren't on screen mount in one commit: about a
 *  screenful. The rest of a longer page follows in batches of the same. */
const ROW_BATCH = 30;

interface PinInfo {
  side: "left" | "right";
  /** Px from its edge: the pinned columns' widths between. */
  offset: number;
  /** The pinned column nearest the scrolling ones: it carries the hairline. */
  edge: boolean;
  /** The table's first (or last) column: its fills round like the row's. */
  outer: boolean;
}

// Corner radii for a pinned cell's fills on the table's outer edge, per
// shape (literal classes, so Tailwind sees them): left / right match the
// hover (shape.bg), the corners the merged selection (shape.mergedBg,
// 16px in pill, not 20).
const PIN_RADIUS = {
  left: { rounded: "rounded-l-lg", pill: "rounded-l-[20px]", sharp: "rounded-l-[1px]" },
  right: { rounded: "rounded-r-lg", pill: "rounded-r-[20px]", sharp: "rounded-r-[1px]" },
  tl: { rounded: "rounded-tl-lg", pill: "rounded-tl-2xl", sharp: "rounded-tl-[1px]" },
  bl: { rounded: "rounded-bl-lg", pill: "rounded-bl-2xl", sharp: "rounded-bl-[1px]" },
  tr: { rounded: "rounded-tr-lg", pill: "rounded-tr-2xl", sharp: "rounded-tr-[1px]" },
  br: { rounded: "rounded-br-lg", pill: "rounded-br-2xl", sharp: "rounded-br-[1px]" },
} as const;

/** A pinned cell's classes and offset. It sticks always and is always
 *  opaque (PinLayers), scrolled or not: the row's fills are drawn over the
 *  frozen columns instead of showing through them. A cell that turned
 *  opaque only once the table scrolled did so a frame or two after the
 *  scroll itself, which runs on the compositor, and the fill doubled or
 *  the text showed through in between. Only the edge's hairline follows
 *  the scroll: `--ff-pin` turns 1 while content passes under (a
 *  scroll-driven animation, PIN_CSS; in Firefox the root's data-x-start /
 *  data-x-end). */
function pinProps(pin: PinInfo | undefined) {
  if (!pin) return { className: undefined, style: undefined };
  const left = pin.side === "left";
  return {
    className: cn(
      // z-[2]: above whatever a scrolling cell lifts to z-[1] (a date
      // editor's trigger, a chip's parts), which at an equal z painted over
      // the pinned cells in DOM order as it scrolled under them; a raised
      // editor (z-30) still covers them, as it covers its neighbors.
      // --ff-frozen: the cell covers what rides behind the table (the box
      // carried by the highlight), so its own box answers the hover, unless
      // the table carries one over the frozen columns (PIN_CSS).
      "sticky z-[2] [--ff-pin:0] [--ff-frozen:1]",
      // The cell's own bottom rule sits in its border, outside the layers
      // below (and out of reach where the cell clips), so the rules of the
      // cells scrolling under showed through it. A 1px strip
      // of the page color covers that border, and the cell's own rule
      // still draws over it. (A row's fill is drawn over the frozen
      // columns as a whole, strip included.)
      "bg-no-repeat [background-origin:border-box] [background-position:bottom] [background-size:100%_1px]",
      "[background-image:linear-gradient(var(--background),var(--background))]",
      left ? "ff-pin-l group-data-x-start/pin:[--ff-pin:1]" : "ff-pin-r group-data-x-end/pin:[--ff-pin:1]"
    ),
    style: left ? { left: pin.offset } : { right: pin.offset },
  };
}

// The scroll-driven half of pinning: a pinned cell's `--ff-pin` flips to 1
// once the table has scrolled 1px past its side, read from the scroll box's
// own timeline, and shows the hairline at the frozen edge. One animation
// a side, on the table, that every pinned cell inherits from, rather than
// one running on each cell (three a row). Nothing a cell
// needs to hide what scrolls under it depends on this (see pinProps).
// Rendered once per page (React hoists and dedupes it by href).
const PIN_CSS = `
@keyframes ff-fade-on { from { opacity: 0 } to { opacity: 1 } }
@keyframes ff-ride { from { transform: translateY(0) } to { transform: translateY(calc(-1 * var(--ff-scroll-y, 0px))) } }
@keyframes ff-fade-off { from { opacity: 1 } to { opacity: 0 } }
[data-ff-table] { --ff-fade: 48px; --ff-inset-l: 0px; --ff-inset-r: 0px; --ff-head: 0px; }
[data-ff-table] [data-slot=scroll-area-viewport][data-scroll-held] { overflow: hidden !important; }
[data-ff-table][data-text-editing] .table-row-highlight, [data-ff-table][data-text-editing] [data-row-hover] { visibility: hidden; }
[data-ff-table][data-no-row-hover] .table-row-highlight { background-color: transparent !important; }
[data-ff-table][data-no-row-hover] [data-row-hover] { visibility: hidden; }
[data-ff-table][data-text-editing] [data-pin-marker-band] { visibility: hidden; }
[data-ff-table][data-carry-box] tbody td[data-column-id=select], [data-ff-table][data-carry-grip] tbody td[data-column-id=drag] { --ff-frozen: 0; }
[data-ff-table][data-no-row-hover] tbody tr.is-active > td.text-muted-foreground { color: var(--muted-foreground); }
[data-ff-table][data-text-editing] tbody td[data-column-id=select] [role=checkbox][aria-checked=false], [data-ff-table][data-text-editing] tbody [data-row-handle] { visibility: hidden; }
.ff-fade-l, .ff-fade-r { opacity: 0; }
@supports (timeline-scope: --ff-table-x) {
  [data-slot=scroll-area][data-ff-table] { timeline-scope: --ff-table-x, --ff-table-y; }
  [data-ff-table] [data-slot=scroll-area-viewport] { scroll-timeline: --ff-table-x inline, --ff-table-y block; }
  .ff-ride { animation: ff-ride linear both; animation-timeline: --ff-table-y; }
  .ff-fade-l { animation: ff-fade-on linear both; animation-timeline: --ff-table-x; animation-range: 0 var(--ff-fade, 48px); }
  .ff-fade-r { animation: ff-fade-off linear both; animation-timeline: --ff-table-x; animation-range: calc(100% - var(--ff-fade, 48px)) 100%; }
}
@keyframes ff-pin-on { from { --ff-pin-l: 0 } to { --ff-pin-l: 1 } }
@keyframes ff-pin-off { from { --ff-pin-r: 1 } to { --ff-pin-r: 0 } }
@supports (animation-timeline: scroll()) {
  [data-ff-table] table { animation: ff-pin-on linear both, ff-pin-off linear both; animation-timeline: scroll(nearest inline), scroll(nearest inline); animation-range: 0px 2px, calc(100% - 2px) 100%; }
  [data-ff-table] .ff-pin-l { --ff-pin: var(--ff-pin-l, 0); }
  [data-ff-table] .ff-pin-r { --ff-pin: var(--ff-pin-r, 0); }
}`;

/** A pinned cell's own surface: the page background, always there, and
 *  the hairline at the pinned columns' edge, which fades with `--ff-pin`
 *  (only while content passes under). The row's fills are drawn over the
 *  frozen columns as a whole (see the overlay in DataTable). */
function PinLayers({ pin, children }: { pin: PinInfo; children?: ReactNode }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-[1]">
      {/* 1px past its far side (and the table's clipped left edge): at a
          fractional position each cell's fill snaps to the pixel grid on
          its own, which left a hairline between two pinned cells where
          text scrolling under showed through. Only ever under the NEXT
          cell, which paints later: reaching back over the previous one
          cut a 1px line of page color through its hover and selection. */}
      <span
        data-pin-bg=""
        className={cn(
          "absolute inset-y-0 left-0 right-0 bg-background",
          // Not the table's last column either: nothing follows it, and a
          // pixel past the table's end is a pixel of sideways scroll, which
          // read as "content under the frozen column" on a table that fits.
          !(pin.side === "left" && pin.edge) && !(pin.side === "right" && pin.outer) && "-right-px",
          pin.side === "left" && pin.outer && "-left-px"
        )}
      />
      {children}
      {pin.edge && (
        // The rule is a span inside the edge cell. A see-through tint of
        // the text color, not the rows' (opaque, light) rule color: that
        // one vanished over a selected or hovered row's fill, where this
        // darkens whatever is under it.
        <span className={cn("absolute inset-y-0 w-px bg-foreground/[0.08] opacity-(--ff-pin)", pin.side === "left" ? "right-0" : "left-0")} />
      )}
    </span>
  );
}

/** The tree line under an open row: a 1px rule dropped from the center of
 *  the parent's chevron through every row below it, so a sub-row reads as
 *  its parent's without a fill of its own (a fill would cover the hover
 *  and selection drawn behind the table). Sub-rows don't indent: their
 *  text lines up with the parent's, past the chevron's slot, which the
 *  line runs through at every depth. Placed from the cell's left padding,
 *  `--expander-pl`, which the table sets. */
function SubRowGuides({
  row,
  expanded,
  grouped,
  alignTop,
}: {
  row: Row<unknown>;
  expanded: boolean;
  /** The next row is a sub-row too: the line runs on into it. */
  grouped: boolean;
  alignTop: boolean;
}) {
  // The center of the chevron's 24px slot (12px in, less the rule's half).
  const x = "calc(var(--expander-pl) + 11.5px)";
  const rule = "pointer-events-none absolute w-px bg-border";
  const chevron = row.subRows.length > 0;
  return (
    <>
      {row.depth > 0 &&
        (chevron ? (
          // A sub-row with a chevron of its own: the line stops 6px above
          // it rather than running through it (nothing, in a row no taller
          // than the chevron and its gaps).
          <span
            aria-hidden
            className={cn(
              rule,
              "top-0",
              alignTop ? "h-[max(0px,calc(var(--table-cell-py)+0.5lh-18px))]" : "bottom-[calc(50%+18px)]"
            )}
            style={{ left: x }}
          />
        ) : (
          // Each row's piece covers its own bottom rule (a pinned cell's fill
          // would paint over a piece reaching up from the row below); the
          // group's last row stops 8px short of its rule.
          <span aria-hidden className={cn(rule, "top-0", grouped ? "-bottom-px" : "bottom-2")} style={{ left: x }} />
        ))}
      {chevron && (expanded || (row.depth > 0 && grouped)) && (
        // From 6px under the chevron (12px, half its 24px, + 6) to the
        // row's bottom: an open row's own line, or its parent's picking up
        // again under a closed sub-row's chevron.
        <span
          aria-hidden
          className={cn(rule, "-bottom-px", alignTop ? "top-[calc(var(--table-cell-py)+0.5lh+18px)]" : "top-[calc(50%+18px)]")}
          style={{ left: x }}
        />
      )}
    </>
  );
}

/** The chevron that opens a row's sub-rows. Not a tab stop: from the row,
 *  → opens and ← closes. Turns a quarter on spring.fast. */
function ExpandToggle({
  expanded,
  count,
  sharp,
  onToggle,
}: {
  expanded: boolean;
  /** How many sub-rows it opens: the tooltip names the next click with
   *  it, as the select-all box does with its rows. */
  count: number;
  sharp: boolean;
  onToggle: () => void;
}) {
  const icons = useIcons();
  const Chevron = icons["chevron-right"];
  const action = expanded ? "Collapse" : "Expand";
  return (
    <Tooltip content={`${action} ${count}`} side="top" hoverable={false}>
    <button
      type="button"
      tabIndex={-1}
      aria-expanded={expanded}
      aria-label={`${action} ${count} ${count === 1 ? "sub-row" : "sub-rows"}`}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        // 24px, a small ghost icon button (its hover fill and color, the
        // 14px chevron), so it reads and hits like a button; above an
        // editor's reach.
        "relative z-[1] flex size-6 shrink-0 items-center justify-center text-muted-foreground outline-none",
        "transition-colors duration-80 hover:bg-hover hover:text-foreground",
        sharp ? "rounded-[1px]" : "rounded-[4px]"
      )}
    >
      {/* A quarter turn over the moderate tier's 160ms, ease-out, as a
          transform string so it runs as a browser animation off the main
          thread: opening a row inserts its sub-rows in the same frame, and
          a JS-driven rotate stalled through it and jumped (0, 17, 67°). A
          tween, not the spring, so it lands on time instead of creeping
          the last degrees. */}
      <motion.span
        className="flex"
        initial={false}
        animate={{ transform: expanded ? "rotate(90deg)" : "rotate(0deg)" }}
        transition={{ type: "tween", ease: [0.22, 1, 0.36, 1], duration: spring.moderate.duration }}
      >
        <Chevron size={14} strokeWidth={1.5} />
      </motion.span>
    </button>
    </Tooltip>
  );
}

// ── Body row ─────────────────────────────────────────────

interface DataTableBodyRowProps<TData> {
  table: TanStackTable<TData>;
  row: Row<TData>;
  i: number;
  selected: boolean;
  /** Selected, and the first (or last) of its run: its pinned fills round. */
  /** The pinned columns, by id. Stable until a pin or its width changes. */
  pins: Record<string, PinInfo>;
  /** Its right-click menu is open: it stays lit while the pointer is on
   *  the menu. */
  menuOpen: boolean;
  /** Compared only: some, not all, of its sub-rows are selected. */
  someSelected: boolean;
  expanded: boolean;
  /** The next row is a sub-row: an open group reads as one block, with no
   *  rule under its parent or between its sub-rows (the last keeps its
   *  rule, closing the group). */
  grouped: boolean;
  /** The column that carries the chevron and the indent, with sub-rows. */
  expanderId: string | undefined;
  /** Stable for the table's life. */
  onToggleExpand: (row: Row<unknown>) => void;
  /** Compared only: new column definitions redraw the cells. */
  columns: unknown;
  /** Compared only: the visible columns and their text fitting. */
  layoutKey: string;
  onRowClick?: (row: Row<TData>) => void;
  rowsFocusable: boolean;
  editable: boolean;
  sized: boolean;
  alignTop: boolean;
  swapping: boolean;
  compact: boolean;
  shapeVariant: keyof typeof SKELETON_BAR_RADIUS;
}

/** One body row. Memoized: it redraws when its record (a new row object),
 *  its selection, the columns, their layout or the table's look change, not
 *  on every change to the table's state. A cell that reads other table
 *  state should live in a column you redefine when that state changes. */
/** A row with a handle and a box shares one tooltip bubble between them:
 *  it glides from one to the other instead of closing and opening again. */
function RowTooltips({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? <TooltipGroup>{children}</TooltipGroup> : children;
}

/** Whether two Row objects stand for the same record in the same place in
 *  the data. TanStack builds every Row again whenever `data` is a new
 *  array, so after one edit, one moved row, one undo or one delete, every
 *  row is a new object though all but a few hold the record they held.
 *  Compared by object, every cell of every row rendered again each time;
 *  compared by record, only the rows that changed do. (A row kept this way
 *  keeps its older Row object, which reads the same record and the table's
 *  current state.) */
function sameRecord(a: Row<unknown>, b: Row<unknown>): boolean {
  if (a === b) return true;
  return (
    a.id === b.id &&
    a.original === b.original &&
    a.index === b.index &&
    a.depth === b.depth &&
    a.parentId === b.parentId &&
    a.subRows.length === b.subRows.length &&
    a.subRows.every((sub, i) => sub.original === b.subRows[i].original)
  );
}

type DataTableRowCellsProps = Pick<
  DataTableBodyRowProps<unknown>,
  | "table"
  | "row"
  // Not read in the cells: it re-renders them when the row's selection
  // changes, which the box in the selection column draws from the row.
  | "selected"
  | "pins"
  | "someSelected"
  | "expanded"
  | "grouped"
  | "expanderId"
  | "onToggleExpand"
  | "columns"
  | "layoutKey"
  | "editable"
  | "sized"
  | "alignTop"
  | "swapping"
  | "compact"
  | "shapeVariant"
> & {
  /** The page's first row (its date editor carries the label's sizer). */
  lead: boolean;
  skeletonRow: number;
};

/** A row's cells, apart from the row itself: a sort, a page turn or a row
 *  moved by hand changes where a row sits (its index), not what its cells
 *  show. Kept in the row, every cell of every row rendered again on each
 *  of those, editors and all; here they're skipped and the row's DOM just
 *  moves. */
const DataTableRowCells = memo(
  function DataTableRowCells({
    table,
    row,
    pins,
    expanded,
    grouped,
    expanderId,
    onToggleExpand,
    editable,
    sized,
    alignTop,
    swapping,
    compact,
    shapeVariant,
    lead,
    skeletonRow,
  }: DataTableRowCellsProps) {
    "use no memo";
    return (
      <RowTooltips on={LEADING_COLUMNS.every((id) => row.getVisibleCells().some((cell) => cell.column.id === id))}>
      {row.getVisibleCells().map((cell, c) => {
        const meta = cell.column.columnDef.meta;
        const lines = linesOf(table, cell.column);
        const editor = editable ? meta?.editor : undefined;
        const rendered = editor ? (
          <EditableCell
            editor={editor}
            row={row}
            columnId={cell.column.id}
            label={meta?.label ?? (typeof cell.column.columnDef.header === "string" ? cell.column.columnDef.header : cell.column.id)}
            lines={lines}
            value={cell.getValue()}
            lead={lead}
            display={
              typeof editor === "object" && editor.type === "select"
                ? flexRender(cell.column.columnDef.cell, cell.getContext())
                : undefined
            }
          />
        ) : (
          flexRender(cell.column.columnDef.cell, cell.getContext())
        );
        // line-clamp needs a block of its own; a cell isn't one.
        const fitted =
          lines === 2 ? (
            <div className="line-clamp-2 [overflow-wrap:anywhere]">{rendered}</div>
          ) : (
            rendered
          );
        // With sub-rows, the first data column leads with the chevron (or
        // its width, so every row's text lines up, sub-rows included).
        const content =
          cell.column.id === expanderId ? (
            // Rows that read from the top put the chevron on the first
            // line (where the guides under it start from), not the middle
            // of the cell's content: beside a field taller than a line, the
            // middle sat it 10px under the name.
            <span className={cn("flex min-w-0 gap-1", alignTop ? "items-start" : "items-center")}>
              {row.getCanExpand() ? (
                <span className={cn("flex shrink-0 items-center", alignTop && "h-[1lh]")}>
                  <ExpandToggle
                    expanded={expanded}
                    count={row.subRows.length}
                    sharp={shapeVariant === "sharp"}
                    onToggle={() => onToggleExpand(row as Row<unknown>)}
                  />
                </span>
              ) : (
                <span aria-hidden className={cn("w-6 shrink-0", alignTop ? "h-[1lh]" : "h-6")} />
              )}
              <span
                className={cn(
                  "min-w-0 flex-1",
                  // An editor cuts its own text short, and its raised field
                  // must reach past this box.
                  !editor && (lines === 1 || (sized && lines === undefined)) && "truncate"
                )}
              >
                {fitted}
              </span>
            </span>
          ) : (
            fitted
          );
        return (
          <TableCell
            key={cell.column.id}
            data-column-id={cell.column.id}
            className={cn(
              // Content reads at full strength, above the muted
              // headers.
              "text-foreground",
              // Anchors the skeleton that fades over it on landing, and
              // the sub-row guides.
              (swapping || cell.column.id === expanderId) && "relative",
              pinProps(pins[cell.column.id]).className,
              // The strip over its bottom border takes the row's fill.
              // An outer cell's fill rounds, so there the strip stays the
              // page color, except inside a run of selected rows: with
              // another selected row under it the fill runs straight on,
              // and a page-colored strip drew a line between the two.
              // The handles' and the boxes' cells take no strip at all:
              // their fills reach over the border themselves (`tall`
              // below), and a tinted strip under a fill drew the tint
              // twice, as a line between rows.
              alignTop && "align-top",
              // A narrowed column cuts its text short instead of
              // wrapping it onto a second line.
              (lines === 1 || (sized && lines === undefined)) && "truncate",
              // Pinned, the handles' and the boxes' cells let their fills
              // reach over their bottom border (they have no text to cut).
              // Both, whichever comes first: clipped, the first one's
              // rounded fill sat inside the row's own and showed a second,
              // tighter corner.
              pins[cell.column.id] && LEADING_COLUMNS.includes(cell.column.id) && "overflow-visible",
              // Long unbroken text (a URL) breaks anywhere rather
              // than running out of its column.
              lines === "wrap" && "whitespace-normal [overflow-wrap:anywhere]",
              // max-w-0 keeps long text from setting the column's
              // width, so it fits the room the column is given.
              lines !== undefined && "max-w-0",
              // An editor raised past the column shows over its neighbors.
              "has-[[data-cell-expanded]]:overflow-visible",
              // The whole cell is the editor's: a row grown by a
              // wrapped neighbor leaves room under the field, and a
              // press there edits too (see pressCellEditor).
              editor && (editorType(editor) === "text" ? "cursor-text" : "cursor-pointer"),
              meta?.className
            )}
            onClick={editor ? pressCellEditor : undefined}
            style={pinProps(pins[cell.column.id]).style}
          >
            {pins[cell.column.id] && (
              // The cell's own surface while frozen over content. The
              // row's fills (hover, selection) are drawn over the frozen
              // columns as a whole: see the overlay in DataTable.
              <PinLayers pin={pins[cell.column.id]} />
            )}
            {cell.column.id === expanderId && <SubRowGuides row={row} expanded={expanded} grouped={grouped} alignTop={alignTop} />}
            {swapping && (
              // The hand-over: a skeleton over the cell's content box,
              // shown at once (its delayed reveal and pulse turned
              // off, since this row is new) and fading out as the
              // content fades in under it, so the cell is never empty
              // and the content keeps its real layout the whole time.
              <span
                key="skeleton"
                aria-hidden
                className="pointer-events-none absolute inset-0 animate-[reveal-out_120ms_ease-in_forwards] [&_[data-slot=skeleton]]:animate-none"
                style={{ padding: "inherit" }}
              >
                {skeletonFor(cell.column.id, skeletonRow, c, shapeVariant, compact)}
              </span>
            )}
            {textCell(cell.column.id) && !editor ? (
              // Text sits in a block that carries the cell's fitting
              // (a block child escapes the cell's own ellipsis), so
              // it can fade in on landing. Clipped sideways only, so
              // a 24px badge still overhangs its 20px line.
              <span
                key="content"
                className={cn(
                  "block",
                  (lines === 1 || (sized && lines === undefined)) &&
                    "overflow-x-clip text-ellipsis whitespace-nowrap",
                  lines === "wrap" && "whitespace-normal [overflow-wrap:anywhere]",
                  // 160ms in, the moderate tier (CSS can't take the
                  // spring token).
                  swapping && "animate-[reveal-preset_160ms_ease-out_both]"
                )}
              >
                {content}
              </span>
            ) : (
              <Fragment key="content">{content}</Fragment>
            )}
          </TableCell>
        );
      })}
      </RowTooltips>
    );
  },
  // As the row's own list below, less what only the row's shell reads,
  // and by the record rather than TanStack's Row object (see sameRecord).
  (a, b) =>
    sameRecord(a.row, b.row) &&
    a.selected === b.selected &&
    a.pins === b.pins &&
    a.someSelected === b.someSelected &&
    a.expanded === b.expanded &&
    a.grouped === b.grouped &&
    a.expanderId === b.expanderId &&
    a.columns === b.columns &&
    a.layoutKey === b.layoutKey &&
    a.editable === b.editable &&
    a.sized === b.sized &&
    a.alignTop === b.alignTop &&
    a.swapping === b.swapping &&
    a.compact === b.compact &&
    a.shapeVariant === b.shapeVariant &&
    a.lead === b.lead &&
    a.skeletonRow === b.skeletonRow
);

const DataTableBodyRow = memo(
  forwardRef<HTMLTableRowElement, DataTableBodyRowProps<unknown>>(function DataTableBodyRow(
    {
      table,
      row,
      i,
      selected,
      pins,
      menuOpen,
      someSelected,
      columns,
      layoutKey,
      expanded,
      grouped,
      expanderId,
      onToggleExpand,
      onRowClick,
      rowsFocusable,
      editable,
      sized,
      alignTop,
      swapping,
      compact,
      shapeVariant,
    },
    ref
  ) {
    "use no memo";
    // The rule under a row that opens or closes its group switches in the
    // frame the sub-rows come and go: its usual 80ms fade (there for the
    // gliding highlight) left a line fading across the opening group.
    const rowRef = useRef<HTMLTableRowElement | null>(null);
    const attachRow = useCallback(
      (node: HTMLTableRowElement | null) => {
        rowRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref]
    );
    // An insertion effect: every row's runs before any layout effect, so
    // no cell's layout read can commit the new rule without the snap.
    useInsertionEffect(() => {
      const tr = rowRef.current;
      if (!tr) return;
      tr.setAttribute("data-snap-rule", "");
      const frame = requestAnimationFrame(() => tr.removeAttribute("data-snap-rule"));
      return () => cancelAnimationFrame(frame);
    }, [grouped]);
    return (
    <TableRow
      ref={attachRow}
      data-row-id={row.id}
      index={i}
      data-state={selected ? "selected" : undefined}
      onClick={
        onRowClick
          ? (e: MouseEvent<HTMLTableRowElement>) => {
              // React carries clicks up from portals (the row menu's
              // popup) to this row; only clicks inside the row's own
              // DOM count, and not those on a control in it.
              if (!e.currentTarget.contains(e.target as Node)) return;
              if ((e.target as Element).closest(CONTROL)) return;
              onRowClick(row);
            }
          : undefined
      }
      // Rows that select or open are one tab stop for the whole body
      // (roving: the row last focused, else the first), so they have
      // a keyboard path without a stop per row. The stop moves in
      // the DOM, not in state: a re-render of every row on every
      // arrow press is what made held keys drag.
      tabIndex={rowsFocusable ? (i === 0 ? 0 : -1) : undefined}
      onFocus={
        rowsFocusable
          ? (e: FocusEvent<HTMLTableRowElement>) => {
              const tr = e.currentTarget;
              if (e.target !== tr || tr.tabIndex === 0) return;
              tr.parentElement
                ?.querySelectorAll<HTMLElement>("tr[data-row-id][tabindex='0']")
                .forEach((other) => (other.tabIndex = -1));
              tr.tabIndex = 0;
            }
          : undefined
      }
      className={cn(
        onRowClick && "cursor-pointer",
        rowsFocusable && "outline-none",
        menuOpen && MENU_ROW[shapeVariant],
        grouped && "*:border-transparent",
        "data-snap-rule:*:duration-0",
        // Rows each stack on their own (z-10); the one holding a raised
        // editor lifts above the rows after it, so the field covers them.
        "has-[[data-cell-expanded]]:z-30",
        // A focused row looks hovered: Table moves its highlight to
        // it, and its checkbox takes the hover border, in place of
        // a blue ring around the row or the box.
        "[&_[role=checkbox]:focus-visible]:ring-0",
        "[&:is(:focus-visible,:has(:focus-visible))_[role=checkbox]]:border-foreground/40"
      )}
    >
      <DataTableRowCells
        table={table}
        row={row}
        selected={selected}
        pins={pins}
        someSelected={someSelected}
        expanded={expanded}
        grouped={grouped}
        expanderId={expanderId}
        onToggleExpand={onToggleExpand}
        columns={columns}
        layoutKey={layoutKey}
        editable={editable}
        sized={sized}
        alignTop={alignTop}
        swapping={swapping}
        compact={compact}
        shapeVariant={shapeVariant}
        lead={i === 0}
        // The skeleton bars' widths cycle by row; only read while they show.
        skeletonRow={swapping ? i : 0}
      />
    </TableRow>);
  }),
  // Every prop that changes what a row draws, or a row keeps drawing its
  // last state: the pins (missing, a sticky switch moved only the header),
  // a selection run's ends (the pinned fills' corners), the open row menu.
  (a, b) =>
    a.row === b.row &&
    a.i === b.i &&
    a.selected === b.selected &&
    a.pins === b.pins &&
    a.menuOpen === b.menuOpen &&
    a.someSelected === b.someSelected &&
    a.expanded === b.expanded &&
    a.grouped === b.grouped &&
    a.expanderId === b.expanderId &&
    a.columns === b.columns &&
    a.layoutKey === b.layoutKey &&
    a.onRowClick === b.onRowClick &&
    a.rowsFocusable === b.rowsFocusable &&
    a.editable === b.editable &&
    a.sized === b.sized &&
    a.alignTop === b.alignTop &&
    a.swapping === b.swapping &&
    a.compact === b.compact &&
    a.shapeVariant === b.shapeVariant
) as <TData>(props: DataTableBodyRowProps<TData>) => ReactNode;

// ── Editable cells ───────────────────────────────────────

interface EditContextValue {
  hold: () => void;
  release: () => void;
  commit: (row: Row<unknown>, columnId: string, value: unknown) => void;
}

const EditContext = createContext<EditContextValue | null>(null);

/** Holds the table's row order while the editor has focus, or a popup of
 *  its open (a calendar, a list). React carries focus events up from
 *  portals, so focus moving into the editor's popup reads as staying in.
 *  Leaving is checked a beat later: a closing popup hands focus back to
 *  its trigger after it has left. */
function useEditHold(ctx: EditContextValue, ref: RefObject<HTMLDivElement | null>) {
  "use no memo";
  const active = useRef(false);
  const open = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const enter = () => {
    clearTimeout(timer.current);
    if (active.current) return;
    active.current = true;
    ctx.hold();
  };
  const check = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const inside = !!ref.current?.contains(document.activeElement);
      if (!active.current || open.current || inside) return;
      active.current = false;
      ctx.release();
    }, 60);
  };
  // An editor that goes away mid-edit (its row filtered or paged out)
  // gives its hold back.
  const release = ctx.release;
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (active.current) release();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on unmount
    []
  );
  return {
    /** Focus inside, or a popup open. */
    busy: () => active.current || open.current,
    onFocus: enter,
    onBlur: check,
    onOpenChange: (next: boolean) => {
      open.current = next;
      if (next) enter();
      else check();
    },
  };
}

const editorType = (e: DataTableEditor) => (typeof e === "string" ? e : e.type);
interface EditorOptions {
  placeholder?: string;
  link?: boolean | ((value: string) => string);
  options?: readonly (number | string | Exclude<DataTableSelectOption, string>)[];
  creatable?: boolean;
}
const editorOptions = (e: DataTableEditor): EditorOptions =>
  typeof e === "string" ? {} : (e as EditorOptions);
const itemText = (item: string | { value: string }) => (typeof item === "string" ? item : item.value);

/** "YYYY-MM-DD" (or a string that starts with one, as dayOf reads them)
 *  read as that day where the viewer is (not UTC midnight, which lands on
 *  the day before west of Greenwich), or a Date as is. */
function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) return value;
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  const [y, m, d] = match.slice(1).map(Number);
  return y && m && d ? new Date(y, m - 1, d) : undefined;
}

function toIsoDay(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Controls that carry their own field (Combobox, DatePicker) sit in the
// row's full height, reaching into the cell's padding just far enough that
// their text (or first chip) starts where the column's text does. The reach
// is each control's own inset less the cell's (12px, 10px compact).
// A control fills the row's height, so a focus ring drawn outside it would
// be cut by the cell's clip: rings inside the cell draw inset.
// Every ring inside an editor draws inset ([--tw-ring-inset:inset] on all of
// it, not only the focused element): a field whose wrapper rings for its
// focused input (the Combobox editors) reached past the cell, which clips.
const CELL_CONTROL =
  "-my-(--table-cell-py) flex min-w-0 items-center [&>*]:min-w-0 [&>*]:flex-1 [&_:focus-visible]:ring-inset [&_*]:[--tw-ring-inset:inset]";
// The Combobox editors drop their field's ring and fills, like the text
// field: the cell's own text, with the text cursor.
const BARE_FIELD =
  "ring-transparent hover:ring-transparent hover:bg-transparent focus-within:ring-transparent focus-within:bg-transparent cursor-text";

// A select's trigger: the row's full height, so a click anywhere in the
// cell opens it.
const SELECT_TRIGGER =
  "flex h-[calc(1lh+2*var(--table-cell-py))] w-full min-w-0 cursor-pointer items-center text-left outline-none";

const CELL_REACH = {
  // Combobox field: 10px in (8px compact).
  number: { default: "-mx-2.5", compact: "-mx-2" },
  // Ghost date trigger: 8px in (6px compact).
  date: { default: "-mx-2", compact: "-mx-1.5" },
  // Chips field: 10px in, the first chip pulled 4px back (8px, 4px compact).
  tags: { default: "-mx-1.5", compact: "-mx-1" },
} as const;

/** Esc in an editor only takes focus out of it: what was typed stays (it
 *  was written as it was typed), and nothing else hears the key (the
 *  selection, the page's own Escape). An editor whose popup is open (a
 *  list, a calendar, a menu) closes it first, and keys that come up from
 *  the popup itself are left to it. Focus goes to the editor's row, where
 *  rows take it, so the arrows and Tab carry on from there; left on the
 *  page, the next key started from nowhere. */
function blurOnEscape(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== "Escape" || e.defaultPrevented) return;
  const target = e.target as HTMLElement;
  if (!e.currentTarget.contains(target) || target.getAttribute("aria-expanded") === "true") return;
  e.preventDefault();
  e.stopPropagation();
  const row = target.closest<HTMLElement>("tr[tabindex]");
  if (row) row.focus();
  else target.blur();
}

/** An editor taking focus brings its whole cell into the table's visible
 *  box first (sideways, by as little as it takes), so a cell half scrolled
 *  out of view never opens its menu or calendar beside the table, past the
 *  edge of whatever holds it. */
function revealCell(e: FocusEvent<HTMLElement> | PointerEvent<HTMLElement>) {
  // Not for a chip's ✕: the scroll would slide it from under the pointer
  // before the press lifts, and the click would miss it (or land on the
  // next chip's).
  if ((e.target as HTMLElement).closest('[data-rest-remove], [aria-label^="Remove "]')) return;
  const td = (e.target as HTMLElement).closest("td");
  const viewport = td?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");
  if (!td || !viewport) return;
  const r = td.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  // Clear of the edge fade too, on a side the table can still scroll to:
  // a cell under the fade reads as out of view.
  const fade = parseFloat(getComputedStyle(viewport).getPropertyValue("--scroll-fade-size")) || 48;
  const max = viewport.scrollWidth - viewport.clientWidth;
  const left = v.left + (viewport.scrollLeft > 0 ? fade : 0);
  const right = v.right - (viewport.scrollLeft < max - 1 ? fade : 0);
  let delta = 0;
  if (r.left < left) delta = r.left - left;
  else if (r.right > right) delta = Math.min(r.right - right, r.left - left);
  if (!delta) return;
  viewport.dataset.revealedAt = String(performance.now());
  viewport.scrollLeft = Math.max(0, Math.min(max, viewport.scrollLeft + delta));
}

/** A click in an editable cell that missed its editor (the room a taller
 *  row leaves under it, or its padding) presses the editor itself: a
 *  field takes focus with the caret at the end, a trigger (or a
 *  combobox's field) gets the press sequence a real click on it would,
 *  so every menu, list and calendar opens however its primitive listens
 *  (pointerdown or click). */
const CELL_EDITOR_TARGETS = [
  "textarea",
  'input:not([type=hidden]):not([tabindex="-1"])',
  "[role=textbox]",
  "[role=combobox]",
  "[aria-haspopup]",
  "button",
];
function pressCellEditor(e: React.MouseEvent<HTMLElement>) {
  const target = e.target as Element;
  if (e.button !== 0 || e.defaultPrevented) return;
  if (target.closest("input, textarea, button, a[href], [role=textbox], [role=combobox], [role=checkbox], [aria-haspopup]"))
    return;
  // A raised field or an open popup already has the cell's attention.
  if (e.currentTarget.querySelector("[data-cell-expanded]")) return;
  // An editor that takes the click on its own box (a link's "beside the
  // text") hears it there.
  if (target.closest("[data-cell-editor]")) return;
  const own = e.currentTarget.querySelector<HTMLElement>("[data-cell-editor]");
  if (own) {
    e.preventDefault();
    own.click();
    return;
  }
  const field = firstEditorTarget(e.currentTarget);
  if (!field) return;
  e.preventDefault();
  pressField(field);
}

/** The control a cell's editor is worked through: its field, else its
 *  trigger. */
function firstEditorTarget(root: Element | null) {
  if (!root) return null;
  for (const selector of CELL_EDITOR_TARGETS) {
    const field = root.querySelector<HTMLElement>(selector);
    if (field) return field;
  }
  return null;
}

/** Presses an editor's control as a real click on it would. */
function pressField(field: HTMLElement) {
  // Checked inline (not through a const) so TypeScript narrows `field`.
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    field.focus();
    const end = field.value.length;
    field.setSelectionRange?.(end, end);
    // A combobox's field (number, tags) goes on to open its list.
    if (field.getAttribute("role") !== "combobox") return;
  }
  const r = field.getBoundingClientRect();
  const at = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  field.dispatchEvent(new globalThis.PointerEvent("pointerdown", { ...at, pointerType: "mouse", isPrimary: true }));
  field.dispatchEvent(new globalThis.MouseEvent("mousedown", at));
  field.focus();
  field.dispatchEvent(new globalThis.PointerEvent("pointerup", { ...at, pointerType: "mouse", isPrimary: true }));
  field.dispatchEvent(new globalThis.MouseEvent("mouseup", at));
  field.dispatchEvent(new globalThis.MouseEvent("click", at));
}

function EditableCell<TData>(props: Parameters<typeof EditorBody<TData>>[0]) {
  return (
    // A box of no layout of its own, there to hear Escape from any editor
    // and to bring the cell into view as one takes focus.
    <div
      className="contents"
      // Before the editor hears it: a Combobox field takes Esc on a closed
      // list as "clear", and a number just confirmed was wiped.
      onKeyDownCapture={blurOnEscape}
      onFocus={revealCell}
      // Safari doesn't focus a button on click: the press brings it in too.
      onPointerDownCapture={revealCell}
    >
      <EditorBody {...props} />
    </div>
  );
}

function EditorBody<TData>({
  editor,
  row,
  columnId,
  label,
  lines,
  value,
  display,
  lead = false,
}: {
  editor: DataTableEditor;
  row: Row<TData>;
  columnId: string;
  /** The editor's name: its column's (the table gives the row). */
  label: string;
  /** The column's text fitting: 2 lines or "wrap" edit in a textarea. */
  lines: ColumnLines | undefined;
  value: unknown;
  /** A select's trigger: the column's own cell. */
  display?: ReactNode;
  /** The page's first row: its date editor carries the label's sizer. */
  lead?: boolean;
}) {
  "use no memo";
  const ctx = useContext(EditContext)!;
  const boxRef = useRef<HTMLDivElement>(null);
  const hold = useEditHold(ctx, boxRef);
  const sizeClasses = useSize();
  const step = sizeClasses.variant === "compact" ? "compact" : "default";
  const commit = (next: unknown) => ctx.commit(row as Row<unknown>, columnId, next);
  const type = editorType(editor);
  const options = editorOptions(editor);
  // The table's visible box, caught as the editor takes focus (before any
  // popup of its opens), so the popup stays inside it rather than reaching
  // past the edge of whatever holds the table.
  const [boundary, setBoundary] = useState<Element | null>(null);
  const onFocus = () => {
    hold.onFocus();
    setBoundary(boxRef.current?.closest("[data-slot=scroll-area]") ?? null);
  };

  // The editors that carry a whole control (a menu, a combobox, a date
  // picker) are live only while they can be used. At rest the cell shows
  // a stand-in: the same pixels, a handful of plain elements, no state.
  // The pointer entering the row wakes the row's editors, well before a
  // click can land; focus on a stand-in (Tab) or a press on one (touch, a
  // script) wakes its own and hands the focus or the press on. An editor
  // goes back to sleep once the pointer has left its row and it holds
  // neither focus nor an open popup, so the live ones never add up to
  // more than a row or two. A table of always-live editors paid for
  // every one of them on first paint and again for each page, sort and
  // opened parent. The page's first date stays live: it carries the
  // label sizer the others read.
  const lazy = type === "select" || type === "number" || type === "tags" || (type === "date" && !lead);
  const [live, setLive] = useState(false);
  const restRef = useRef<HTMLDivElement>(null);
  const wake = useRef<{ how: "focus" | "press"; pick?: (box: Element) => HTMLElement | null } | null>(null);
  const over = useRef(false);
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sleep = () => {
    clearTimeout(idle.current);
    // After the hold's own check (60ms), which settles whether focus left.
    idle.current = setTimeout(() => {
      if (over.current || hold.busy() || boxRef.current?.contains(document.activeElement)) return;
      startTransition(() => setLive(false));
    }, 120);
  };
  const onBlur = () => {
    hold.onBlur();
    if (lazy) sleep();
  };
  useEffect(() => {
    if (!lazy) return;
    const tr = (restRef.current ?? boxRef.current)?.closest("tr");
    if (!tr) return;
    // Not urgent: rows passing under the pointer (a sweep, a scroll) wake
    // without holding anything up, and one the pointer has already left
    // by the time React gets to it never mounts at all.
    // Only the editors typed into in place (number, tags) wake under the
    // pointer. A select and a date are pop-ups behind a trigger the
    // stand-in already is: they wait for the press.
    const hover = type === "number" || type === "tags";
    const enter = () => {
      over.current = true;
      clearTimeout(idle.current);
      if (hover) startTransition(() => setLive(true));
    };
    const leave = () => {
      over.current = false;
      sleep();
    };
    // A press wakes at once. One that lands on this cell's stand-in (a
    // click the instant the pointer enters the row, a touch) is handed to
    // the editor as it mounts: the element under the press is gone by the
    // time it lifts, so no click would follow. On a chip's ✕, that ✕ is
    // pressed rather than the field. Read here, in the capture phase: the
    // editor is in place before the event reaches the stand-in.
    const down = (e: globalThis.PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      // Its own cell's press only (the padding included: the cell's click
      // then presses the editor, awake by then).
      const rest = restRef.current;
      if (!rest || !target || !rest.closest("td")?.contains(target)) return;
      if (e.button === 0 && rest.contains(target)) {
        const tag = target.closest<HTMLElement>("[data-rest-remove]")?.dataset.restRemove;
        wake.current = {
          how: "press",
          pick:
            tag === undefined
              ? undefined
              : (box) => box.querySelector<HTMLElement>(`[aria-label="Remove ${CSS.escape(tag)}"]`),
        };
        // The press's own mousedown follows, aimed at whatever is left
        // where the stand-in was (an ancestor, as far out as the page),
        // and would take the focus the editor was just given, by default
        // or through that ancestor's own handler. Nothing else hears it.
        // (Only the real one: the press handed to the editor sends its own.)
        const keep = (down: Event) => {
          if (!down.isTrusted) return;
          document.removeEventListener("mousedown", keep, true);
          down.preventDefault();
          down.stopPropagation();
        };
        const done = (up: Event) => {
          if (!up.isTrusted) return;
          document.removeEventListener("mousedown", keep, true);
          document.removeEventListener("pointerup", done, true);
        };
        document.addEventListener("mousedown", keep, true);
        document.addEventListener("pointerup", done, true);
      }
      setLive(true);
    };
    tr.addEventListener("pointerenter", enter);
    tr.addEventListener("pointerleave", leave);
    tr.addEventListener("pointerdown", down, true);
    return () => {
      clearTimeout(idle.current);
      tr.removeEventListener("pointerenter", enter);
      tr.removeEventListener("pointerleave", leave);
      tr.removeEventListener("pointerdown", down, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the row is the cell's for its life
  }, [lazy, type]);
  useLayoutEffect(() => {
    // Focus moves in the same commit, so it is never seen anywhere else.
    const box = boxRef.current;
    if (!live || wake.current?.how !== "focus" || !box) return;
    wake.current = null;
    firstEditorTarget(box)?.focus();
  }, [live]);
  useEffect(() => {
    // A press waits for the control's own effects: a part pressed before
    // them (a chip's ✕) didn't answer yet.
    const woken = wake.current;
    const box = boxRef.current;
    if (!live || woken?.how !== "press" || !box) return;
    wake.current = null;
    const pick = woken.pick;
    if (!pick) {
      const field = firstEditorTarget(box);
      if (field) pressField(field);
      return;
    }
    // A part of a list (a chip) knows its own place only a render after
    // it mounts: pressed sooner, its ✕ removes nothing.
    const frame = requestAnimationFrame(() => {
      const part = pick(box);
      if (part) pressField(part);
    });
    return () => cancelAnimationFrame(frame);
  }, [live]);
  // The stand-in's tab stop: focus or a click on it wakes the editor and
  // goes on to the real control.
  const rest = {
    onFocus: () => {
      wake.current ??= { how: "focus" };
      setLive(true);
    },
    onClick: () => {
      wake.current ??= { how: "press" };
      setLive(true);
    },
  };

  // A link keeps its own field (the text follows the link) at any lines.
  if (type === "text" && !options.link && (lines === 2 || lines === "wrap")) {
    return (
      <div ref={boxRef} onFocus={onFocus} onBlur={onBlur} className="min-w-0">
        <WrappingField
          label={label}
          value={value == null ? "" : String(value)}
          placeholder={options.placeholder}
          maxLines={lines === 2 ? 2 : undefined}
          onChange={commit}
          onKeyDown={(e) => {
            // One paragraph: Enter finishes, as in the one-line field.
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLTextAreaElement).blur();
            }
          }}
        />
      </div>
    );
  }

  if (type === "text" && options.link) {
    const text = value == null ? "" : String(value);
    const link = options.link;
    return (
      <LinkField
        boxRef={boxRef}
        onFocus={onFocus}
        onBlur={onBlur}
        label={label}
        value={text}
        href={typeof link === "function" ? link(text) : /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`}
        placeholder={options.placeholder}
        onChange={commit}
      />
    );
  }

  if (type === "text") {
    return (
      <div ref={boxRef} onFocus={onFocus} onBlur={onBlur} className="relative h-[1lh] min-w-0">
        <PlainTextField
          label={label}
          value={value == null ? "" : String(value)}
          placeholder={options.placeholder}
          onChange={commit}
        />
      </div>
    );
  }

  if (type === "select") {
    const text = value == null ? "" : String(value);
    if (!live)
      return (
        <div ref={restRef} className={CELL_CONTROL}>
          <button
            type="button"
            aria-label={`${label}: ${text}`}
            aria-haspopup="menu"
            aria-expanded={false}
            {...rest}
            className={SELECT_TRIGGER}
          >
            {display ?? text}
          </button>
        </div>
      );
    return (
      <SelectEditor
        boxRef={boxRef}
        hold={hold}
        onFocus={onFocus}
        onBlur={onBlur}
        value={value == null ? "" : String(value)}
        options={(options.options as readonly DataTableSelectOption[] | undefined) ?? []}
        label={label}
        display={display}
        boundary={boundary}
        onChange={commit}
      />
    );
  }

  if (type === "number") {
    if (!live)
      return (
        <div ref={restRef} className={cn(CELL_CONTROL, CELL_REACH.number[step])}>
          <RestField compact={step === "compact"} className="tabular-nums">
            <span
              role="combobox"
              tabIndex={0}
              aria-label={label}
              aria-expanded={false}
              aria-haspopup="listbox"
              {...rest}
              // No width of its own, like the field it stands for: the
              // column's width comes from its header.
              className={cn(
                "w-0 min-w-0 flex-1 overflow-hidden whitespace-nowrap outline-none",
                sizeClasses.field,
                step === "compact" ? "leading-5" : "leading-6",
                typeof value !== "number" && "text-muted-foreground"
              )}
            >
              {typeof value === "number" ? String(value) : options.placeholder}
            </span>
          </RestField>
        </div>
      );
    return (
      <NumberEditor
        boundary={boundary}
        reach={CELL_REACH.number[step]}
        boxRef={boxRef}
        onFocus={onFocus}
        onBlur={onBlur}
        value={typeof value === "number" ? value : null}
        options={options.options as readonly number[] | undefined}
        placeholder={options.placeholder}
        label={label}
        onChange={commit}
      />
    );
  }

  if (type === "date") {
    const date = toDate(value);
    if (lazy && !live) {
      const text = date ? formatDateLabel(date) : (options.placeholder ?? "Pick a date");
      return (
        <div
          ref={restRef}
         
          className={cn(
            CELL_CONTROL,
            CELL_REACH.date[step],
            "[&_[data-slot=date-picker-trigger]>span]:min-w-(--ff-date-w)"
          )}
        >
          <div
            data-slot="date-picker"
            className={cn("relative inline-flex min-w-0 items-center", sizeClasses.control, sizeClasses.text)}
          >
            <span className="inline-flex h-full items-center">
              <button
                type="button"
                data-slot="date-picker-trigger"
                aria-label={`${label}: ${text}`}
                aria-haspopup="dialog"
                aria-expanded={false}
                {...rest}
                className={cn(
                  "relative z-[1] inline-flex h-full cursor-pointer items-center whitespace-nowrap outline-none",
                  step === "compact" ? "px-1.5" : "px-2",
                  date ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <span className="inline-grid text-left tabular-nums">
                  <span className="col-start-1 row-start-1 [text-box:trim-both_cap_alphabetic]">{text}</span>
                </span>
              </button>
            </span>
          </div>
        </div>
      );
    }
    return (
      <div
        ref={boxRef}
        onFocus={onFocus}
        onBlur={onBlur}
        // A date trigger holds the width of its widest label, so no date
        // changes the trigger's size. DatePicker does that with an
        // invisible stack of every weekday and month name, 26 elements a
        // trigger. In a table only the page's first row carries the stack:
        // its width is read into --ff-date-w (see DataTable), and every
        // other row's label takes it as a min-width. Same widths, a
        // fraction of the elements.
        data-date-lead={lead || undefined}
        className={cn(
          CELL_CONTROL,
          CELL_REACH.date[step],
          !lead && "[&_[data-slot=date-picker-trigger]>span]:min-w-(--ff-date-w)"
        )}
      >
        <DatePicker
          variant="ghost"
          fitLabel={!lead}
          aria-label={label}
          value={date}
          placeholder={options.placeholder}
          onOpenChange={hold.onOpenChange}
          onValueChange={(next) => {
            const day = next instanceof Date ? next : undefined;
            // A string keeps whatever follows its day (a timestamp's time).
            commit(
              day ? (typeof value === "string" ? toIsoDay(day) + (dayOf(value) ? value.slice(10) : "") : day) : null
            );
          }}
          className="min-w-0"
        />
      </div>
    );
  }

  if (!live) {
    const tags = Array.isArray(value) ? (value as string[]) : [];
    return (
      <div ref={restRef} className={cn(CELL_CONTROL, CELL_REACH.tags[step], tagsFit(lines === "wrap"))}>
        <RestTags
          tags={tags}
          label={label}
          placeholder={options.placeholder}
          compact={step === "compact"}
          rest={rest}
        />
      </div>
    );
  }
  return (
    <TagsEditor
      boundary={boundary}
      wrap={lines === "wrap"}
      reach={CELL_REACH.tags[step]}
      boxRef={boxRef}
      onFocus={onFocus}
      onBlur={onBlur}
      value={Array.isArray(value) ? (value as string[]) : []}
      options={(options.options as readonly string[] | undefined) ?? []}
      creatable={!!options.creatable}
      placeholder={options.placeholder}
      label={label}
      onChange={commit}
    />
  );
}

// ── One-line text editors ──

/** The widest a raised cell editor grows; longer text wraps inside it. */
const EXPANDED_MAX = 400;

let measureCtx: CanvasRenderingContext2D | null | undefined;

/** The width of a value on one line, in the field's own font. */
function textWidth(el: HTMLElement, text: string) {
  if (measureCtx === undefined) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 0;
  const cs = getComputedStyle(el);
  measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return measureCtx.measureText(text).width;
}

/** A one-line cell's editor while it has focus: a bare textarea on the
 *  cell's own line while the text fits; once it's wider than the cell, a
 *  raised field over the cells beside and below (a hairline, the card
 *  fill, the shape's corners) as wide as the text up to 400px, past which
 *  the text wraps and the field grows down. Its first line stays exactly
 *  where the cell's text was. Enter finishes. */
function CellTextEditor({
  label,
  value,
  placeholder,
  onChange,
  onDone,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  onDone: () => void;
}) {
  const sizeClasses = useSize();
  const shape = useShape();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  // Sized from the text, in the handlers that change it: no extra render.
  const measure = (el: HTMLTextAreaElement) => {
    const room = el.parentElement?.clientWidth ?? 0;
    const text = textWidth(el, el.value || el.placeholder);
    // 8px of padding a side, the 1px hairline, room for the caret.
    if (text <= room) {
      setWidth(null);
      return;
    }
    // Raised, it stops short of the frozen columns on the right (or the
    // box's edge) and wraps instead: past them it slid under the row
    // menus with the text still being typed.
    let cap = EXPANDED_MAX;
    const parent = el.parentElement;
    const box = el.closest<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (parent && box) {
      let edge = box.getBoundingClientRect().right;
      el.closest("tr")
        ?.querySelectorAll<HTMLElement>(".ff-pin-r")
        .forEach((pinned) => {
          if (!pinned.contains(el)) edge = Math.min(edge, pinned.getBoundingClientRect().left);
        });
      // From the field's left edge (9px out from its cell's text), 4px
      // clear of that edge.
      cap = Math.min(cap, Math.floor(edge - (parent.getBoundingClientRect().left - 9) - 4));
    }
    setWidth(Math.max(room + 18, Math.min(cap, Math.ceil(text) + 22)));
  };
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    measure(el);
  }, []);
  // While the field is open the table holds still, both ways: the field
  // hangs from its cell, and scrolled, it slid under the frozen columns
  // and the header with the text still being typed. A mark the table's
  // styles read (PIN_CSS), not an inline style: the scroll box rewrites
  // its own on every render.
  useEffect(() => {
    const box = ref.current?.closest<HTMLElement>("[data-slot=scroll-area-viewport]");
    if (!box) return;
    // And no row lights up: the fill under a field being typed in (or
    // under whichever row the pointer rests on meanwhile) reads as
    // something to click. The same kind of mark, on the table's root.
    const root = box.closest<HTMLElement>("[data-ff-table]");
    // Counted: the next cell's field can open before this one closes,
    // and its marks must outlast this one's cleanup.
    const open = (Number(box.dataset.textEditors) || 0) + 1;
    box.dataset.textEditors = String(open);
    box.setAttribute("data-scroll-held", "");
    root?.setAttribute("data-text-editing", "");
    return () => {
      const left = (Number(box.dataset.textEditors) || 1) - 1;
      if (left > 0) {
        box.dataset.textEditors = String(left);
        return;
      }
      delete box.dataset.textEditors;
      box.removeAttribute("data-scroll-held");
      root?.removeAttribute("data-text-editing");
    };
  }, []);
  // The raised field's height follows its wrapped text.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "";
    if (width !== null) el.style.height = `${el.scrollHeight}px`;
  }, [value, width]);
  const raised = width !== null;
  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={label}
      value={value}
      placeholder={placeholder}
      data-cell-expanded={raised || undefined}
      onChange={(e) => {
        measure(e.currentTarget);
        onChange(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onDone();
        }
      }}
      onBlur={onDone}
      style={raised ? { width } : undefined}
      className={cn(
        "block min-w-0 resize-none overflow-hidden text-foreground outline-none placeholder:text-muted-foreground",
        raised
          ? [
              // Out 9px (8px padding, the hairline) and up to the row's top,
              // its padding putting the first line where the cell's was.
              "absolute -left-[9px] -top-(--table-cell-py) z-30 border border-border bg-card",
              "min-h-[calc(1lh+2*var(--table-cell-py))] px-2 py-[calc(var(--table-cell-py)-1px)]",
              "whitespace-pre-wrap [overflow-wrap:anywhere]",
              shape.input,
            ]
          : "h-[1lh] w-full whitespace-nowrap bg-transparent p-0",
        // The touch size keeps iOS from zooming into the field.
        sizeClasses.field
      )}
    />
  );
}

/** The one-line text editor: at rest the cell's own text, cut short with
 *  an ellipsis (a focusable span, so it never scrolls sideways); a click
 *  anywhere in the cell, or focus, swaps in the editor. */
function PlainTextField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <CellTextEditor
      label={label}
      value={value}
      placeholder={placeholder}
      onChange={onChange}
      onDone={() => setEditing(false)}
    />
  ) : (
    <span
      role="textbox"
      tabIndex={0}
      aria-label={label}
      aria-readonly={false}
      onFocus={() => setEditing(true)}
      // One line, cut short; an invisible layer over the row's full height
      // (its box is the editor's, not this clipped line) takes clicks
      // anywhere in the cell.
      className={cn(
        "block h-[1lh] cursor-text truncate outline-none",
        "before:absolute before:inset-x-0 before:-inset-y-(--table-cell-py) before:content-['']",
        !value && "text-muted-foreground"
      )}
    >
      {value || placeholder}
    </span>
  );
}

/** A text field that reads as a link at rest: a click on the text follows
 *  it, a click beside it (anywhere else in the cell, the right padding
 *  included) swaps in the editor with the caret at the end. F2 on the
 *  focused link edits too. Leaving the editor shows the link again. */
function LinkField({
  boxRef,
  onFocus,
  onBlur,
  label,
  value,
  href,
  placeholder,
  onChange,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  onFocus: () => void;
  onBlur: () => void;
  label: string;
  value: string;
  href: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const sizeClasses = useSize();
  const [editing, setEditing] = useState(false);
  return (
    <div
      ref={boxRef}
      onFocus={onFocus}
      onBlur={onBlur}
      data-cell-editor=""
      onClick={(e) => {
        if (!editing && !(e.target as Element).closest("a")) setEditing(true);
      }}
      // The row's full height and the cell's right padding, so a click
      // anywhere beside the text edits, even when a long address fills
      // the column.
      className={cn(
        "relative -my-(--table-cell-py) flex h-[calc(1lh+2*var(--table-cell-py))] min-w-0 cursor-text items-center",
        sizeClasses.variant === "compact" ? "-mr-2.5 pr-2.5" : "-mr-3 pr-3"
      )}
    >
      {editing ? (
        <div className="relative h-[1lh] min-w-0 flex-1">
          <CellTextEditor
            label={label}
            value={value}
            placeholder={placeholder}
            onChange={onChange}
            onDone={() => setEditing(false)}
          />
        </div>
      ) : (
        <a
          href={href}
          // A web address leaves the app, so the table stays open behind it.
          {...(/^(https?:)?\/\//i.test(href) && { target: "_blank", rel: "noopener noreferrer" })}
          onKeyDown={(e) => {
            if (e.key === "F2") {
              e.preventDefault();
              setEditing(true);
            }
          }}
          aria-keyshortcuts="F2"
          className={cn(
            "min-w-0 cursor-pointer truncate underline decoration-foreground/30 underline-offset-2",
            "transition-colors duration-80 hover:decoration-foreground"
          )}
        >
          {value || placeholder}
        </a>
      )}
    </div>
  );
}

/** The text editor for a column that wraps: a bare textarea that grows
 *  with its text (to two lines for `lines: 2`, where the rest scrolls), so
 *  the cell keeps the shape it has at rest. Sized by hand: field-sizing
 *  isn't everywhere yet. */
function WrappingField({
  label,
  value,
  placeholder,
  maxLines,
  onChange,
  onKeyDown,
}: {
  label: string;
  value: string;
  placeholder?: string;
  maxLines?: number;
  onChange: (value: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const sizeClasses = useSize();
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={label}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      className={cn(
        // The row's padding moves inside, so the whole cell takes the click.
        "-my-(--table-cell-py) block w-full min-w-0 resize-none bg-transparent px-0 py-(--table-cell-py)",
        "cursor-text text-foreground outline-none placeholder:text-muted-foreground",
        "whitespace-normal [overflow-wrap:anywhere]",
        maxLines === 2 ? "max-h-[calc(2lh+2*var(--table-cell-py))] overflow-y-auto [scrollbar-width:none]" : "overflow-hidden",
        // The touch size keeps iOS from zooming into the field.
        sizeClasses.field
      )}
    />
  );
}

/** One of a list, from a menu: the trigger is the column's own cell (so a
 *  badge stays a badge, with the text cursor's place taken by the pointer),
 *  the menu checks the current option. The open menu holds the row order. */
function SelectEditor({
  boxRef,
  hold,
  onFocus,
  onBlur,
  value,
  options,
  label,
  display,
  boundary,
  onChange,
}: {
  boundary: Element | null;
  boxRef: RefObject<HTMLDivElement | null>;
  hold: ReturnType<typeof useEditHold>;
  onFocus: () => void;
  onBlur: () => void;
  value: string;
  options: readonly DataTableSelectOption[];
  label: string;
  display: ReactNode;
  onChange: (value: string) => void;
}) {
  "use no memo";
  const items = options.map((o) => (typeof o === "string" ? { value: o, label: o } : { label: o.value, ...o }));
  const checked = items.findIndex((o) => o.value === value);
  return (
    <div ref={boxRef} onFocus={onFocus} onBlur={onBlur} className={CELL_CONTROL}>
      <DropdownMenu
        onOpenChange={hold.onOpenChange}
      >
        <DropdownTrigger
          render={
            <button
              type="button"
              aria-label={`${label}: ${value}`}
              className={SELECT_TRIGGER}
            >
              {display ?? value}
            </button>
          }
        />
        <DropdownContent
          align="start"
          checkedIndex={checked === -1 ? undefined : checked}
          collisionBoundary={boundary}
          collisionPadding={4}
          className="w-56"
        >
          {items.map((option, i) => (
            <MenuItem
              key={option.value}
              index={i}
              label={option.label}
              // A badge's dot, so the menu matches the cell.
              leading={"color" in option && option.color ? <BadgeDot color={option.color} /> : undefined}
              checked={option.value === value}
              onSelect={() => onChange(option.value)}
            />
          ))}
        </DropdownContent>
      </DropdownMenu>
    </div>
  );
}

function NumberEditor({
  boundary,
  reach,
  boxRef,
  onFocus,
  onBlur,
  value,
  options = [],
  placeholder,
  label,
  onChange,
}: {
  boundary: Element | null;
  reach: string;
  boxRef: RefObject<HTMLDivElement | null>;
  onFocus: () => void;
  onBlur: () => void;
  value: number | null;
  options?: readonly number[];
  placeholder?: string;
  label: string;
  onChange: (value: number | null) => void;
}) {
  "use no memo";
  // The list: the column's options, plus the cell's own value when it's
  // one of none of them, so the field can show it.
  const items = [...new Set([...options, ...(value === null ? [] : [value])])]
    .sort((a, b) => a - b)
    .map(String);
  return (
    <div
      ref={boxRef}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cn(
        CELL_CONTROL,
        reach,
        // The text field takes the column's width rather than setting it.
        "[&_input]:w-0",
        // No chevron: the list opens as you type or press ↓.
        "[&_[aria-label=Open]]:hidden"
      )}
    >
      <Combobox
        items={items}
        value={value === null ? "" : String(value)}
        onValueChange={(v) => {
          const s = Array.isArray(v) ? v[0] : v;
          onChange(s === "" || s === undefined ? null : Number(s));
        }}
        // Any number typed is taken, not just the listed ones.
        onCreate={(query) => {
          const n = Number(query.replace(",", "."));
          return Number.isFinite(n) ? String(n) : undefined;
        }}
        createLabel={(query) => `Use ${query}`}
        // The whole list while the field still shows its own value (on
        // opening); numbers that start with what's typed after that.
        filter={(item, query) => {
          const q = query.trim();
          return q === "" || (value !== null && q === String(value)) || itemText(item).startsWith(q);
        }}
      >
        <ComboboxInput
          variant="borderless"
          aria-label={label}
          inputMode="decimal"
          // Typing replaces the number rather than adding to it.
          onFocus={(e) => e.currentTarget.select()}
          placeholder={placeholder ?? ""}
          className={cn("w-full min-w-0 tabular-nums", BARE_FIELD)}
        />
        <ComboboxContent collisionBoundary={boundary} collisionPadding={4}>
          <ComboboxEmpty>Type a number</ComboboxEmpty>
          <ComboboxList>
            {(item) => (
              <ComboboxItem key={itemText(item)} value={itemText(item)}>
                {itemText(item)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

/** How a tags cell fits its chips, for the editor and its stand-in. */
function tagsFit(wrap: boolean) {
  return cn(
    // One line of chips, as tall as the row: chips past the cell's edge
    // are cut, not wrapped, and the row can't be scrolled by hand (a
    // cell that scrolls inside a table that scrolls caught the wheel).
    // Hidden, not clipped: the field still brings its caret into view
    // while it is typed in. In a column that wraps its text
    // (`lines: "wrap"`), the chips wrap too and the row grows with them,
    // like its text.
    !wrap && "[&_.flex-wrap]:flex-nowrap [&_.flex-wrap]:overflow-x-hidden",
    // On one line, a chip cut at the cell's edge fades out over its last
    // 16px, as truncated text ends in an ellipsis.
    !wrap && "[&_.flex-wrap]:[mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)]",
    "[&_[aria-label=Open]]:hidden"
  );
}

/** A stand-in's field: the borderless Combobox field's box (its height,
 *  its inset), with nothing in it but what shows at rest. */
function RestField({ compact, className, children }: { compact: boolean; className?: string; children: ReactNode }) {
  const sizeClasses = useSize();
  return (
    <div className={cn("flex w-full min-w-0 cursor-text items-center", sizeClasses.control, compact ? "px-2" : "px-2.5", className)}>
      {children}
    </div>
  );
}

const REST_CHIP_RADIUS = { pill: "rounded-full", rounded: "rounded-md", sharp: "rounded-[1px]" };

/** The tags editor at rest, drawn plainly: each chip with its ✕ (a glyph
 *  until the editor wakes, which the pointer does on its way in) and the
 *  field's tab stop after them. */
function RestTags({
  tags,
  label,
  placeholder,
  compact,
  rest,
}: {
  tags: string[];
  label: string;
  placeholder?: string;
  compact: boolean;
  rest: { onFocus: () => void; onClick: () => void };
}) {
  const shape = useShape();
  const sizeClasses = useSize();
  const XIcon = useIcons().x;
  return (
    <div
      className={cn(
        "flex w-full min-w-0 cursor-text !items-start",
        compact ? "min-h-7 px-2 py-1" : "min-h-9 px-2.5 py-1.5"
      )}
    >
      <div className={cn("relative flex min-w-0 flex-1 flex-wrap items-center gap-1", tags.length > 0 && "-ml-1")}>
        {tags.map((tag) => (
          <span key={tag} className="inline-flex max-w-full shrink-0">
            <span
              className={cn(
                "inline-flex max-w-full shrink-0 items-center gap-0.5 bg-hover pl-2 pr-0.5 text-foreground",
                REST_CHIP_RADIUS[shape.variant],
                compact ? "h-5" : "h-6",
                typeClass("caption", compact ? "compact" : "default")
              )}
            >
              <span className="truncate">{tag}</span>
              <span
                aria-hidden
                // A press here before the editor is awake removes this tag.
                data-rest-remove={tag}
                className={cn(
                  "flex shrink-0 items-center justify-center text-muted-foreground",
                  compact ? "size-4" : "size-5"
                )}
              >
                <XIcon size={compact ? 10 : 12} strokeWidth={2} />
              </span>
            </span>
          </span>
        ))}
        <span
          role="combobox"
          tabIndex={0}
          aria-label={label}
          aria-expanded={false}
          aria-haspopup="listbox"
          {...rest}
          className={cn(
            "flex min-w-6 flex-auto overflow-hidden whitespace-nowrap text-muted-foreground outline-none",
            sizeClasses.field,
            compact ? "h-5 leading-5" : "h-6 leading-6"
          )}
        >
          {tags.length === 0 ? placeholder : null}
        </span>
      </div>
    </div>
  );
}

function TagsEditor({
  boundary,
  wrap,
  reach,
  boxRef,
  onFocus,
  onBlur,
  value,
  options,
  creatable,
  placeholder,
  label,
  onChange,
}: {
  boundary: Element | null;
  /** The column wraps its text: the chips wrap onto more lines too. */
  wrap: boolean;
  reach: string;
  boxRef: RefObject<HTMLDivElement | null>;
  onFocus: () => void;
  onBlur: () => void;
  value: string[];
  options: readonly string[];
  creatable: boolean;
  placeholder?: string;
  label: string;
  onChange: (value: string[]) => void;
}) {
  "use no memo";
  // Tags made here join the list for this table's life.
  const [made, setMade] = useState<string[]>([]);
  const items = [...new Set([...options, ...made, ...value])];
  return (
    <div
      ref={boxRef}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cn(CELL_CONTROL, reach, tagsFit(wrap))}
    >
      <Combobox
        multiple
        items={items}
        value={value}
        onValueChange={(v) => onChange(Array.isArray(v) ? v : v ? [v] : [])}
        onCreate={
          creatable
            ? (query) => {
                setMade((old) => [...old, query]);
                return query;
              }
            : undefined
        }
      >
        <ComboboxChips
          variant="borderless"
          aria-label={label}
          placeholder={placeholder ?? ""}
          className={cn("w-full min-w-0", BARE_FIELD)}
        />
        <ComboboxContent collisionBoundary={boundary} collisionPadding={4}>
          <ComboboxEmpty>No tags match</ComboboxEmpty>
          <ComboboxList>
            {(item) => (
              <ComboboxItem key={itemText(item)} value={itemText(item)}>
                {itemText(item)}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

// ── DataTableSearch ──────────────────────────────────────

interface DataTableSearchProps<TData> {
  table: TanStackTable<TData>;
  /** The column id to search. Omitted, the field searches every column. */
  column?: string;
  placeholder?: string;
  /** Starts as a ghost search button that opens into the field, and
   *  closes back once the field is empty and loses focus. `false` keeps
   *  the field open. @default true */
  collapsible?: boolean;
  /** The open field's width, in px. @default 224 */
  width?: number;
  size?: SizeVariant;
  className?: string;
}

/** A search that narrows the rows as you type, by one column or all. It
 *  rests as a ghost icon button; a click opens it into the field (its width
 *  springs open from the button's), and an empty field closes on blur or
 *  Esc. The magnifying glass stays put through both. */
function DataTableSearch<TData>({
  table,
  column,
  placeholder = "Search…",
  collapsible = true,
  width = 224,
  size,
  className,
}: DataTableSearchProps<TData>) {
  "use no memo";
  const icons = useIcons();
  const SearchIcon = icons.search;
  const sizeClasses = useSize(size);
  const compact = sizeClasses.variant === "compact";
  const target = column ? table.getColumn(column) : undefined;
  // The search keeps to the table's global filter, apart from the column
  // filters DataTableFilters sets: on one column it holds { column, query },
  // so a filter chip on that same column stays its own filter.
  const raw = table.getState().globalFilter as DataTableSearchValue | undefined;
  const value = typeof raw === "string" ? raw : (raw?.query ?? "");
  const label = placeholder.replace(/…$/, "");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduceMotion = useReducedMotion();
  // A search with text stays open, whatever opened it.
  const expanded = !collapsible || open || value !== "";
  // Opened from the button: the field takes focus once it's live.
  const focusOnOpen = useRef(false);
  useEffect(() => {
    if (!expanded || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    inputRef.current?.focus();
  }, [expanded]);
  // Closed with Esc: the button takes focus once it's mounted again.
  const focusButton = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (expanded || !focusButton.current) return;
    focusButton.current = false;
    buttonRef.current?.focus();
  }, [expanded]);
  // The button's square: the icon sits at its center, open or closed.
  const box = compact ? 28 : 36;

  const setValue = (next: string) => {
    table.setGlobalFilter(target && next ? { column: target.id, query: next } : next);
    // A search that shrinks the rows starts over on the first page.
    table.setPageIndex(0);
  };

  return (
    <motion.span
      data-slot="data-table-search"
      className={cn("relative block min-w-0 shrink", className)}
      initial={false}
      animate={{ width: expanded ? width : box }}
      transition={reduceMotion ? { duration: 0 } : spring.moderate}
      style={{ maxWidth: "100%" }}
    >
      <SearchIcon
        size={sizeClasses.icon}
        strokeWidth={1.5}
        aria-hidden
        // Centered in the button's square (16px in 36, 14px in 28).
        className={cn(
          "pointer-events-none absolute top-1/2 z-[1] -translate-y-1/2 text-muted-foreground",
          compact ? "left-[7px]" : "left-2.5"
        )}
      />
      {!expanded && (
        <Tooltip content={label}>
          <Button
            variant="ghost"
            size={compact ? "icon-compact" : "icon"}
            ref={buttonRef}
            aria-label={label}
            aria-expanded={false}
            className="absolute inset-0"
            onClick={() => {
              focusOnOpen.current = true;
              setOpen(true);
            }}
          />
        </Tooltip>
      )}
      <Input
        ref={inputRef}
        type="search"
        size={size}
        placeholder={placeholder}
        aria-label={label}
        tabIndex={expanded ? undefined : -1}
        aria-hidden={expanded ? undefined : true}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          if (collapsible && value === "") setOpen(false);
        }}
        onKeyDown={(e) => {
          // Esc clears the search and closes it.
          if (e.key === "Escape" && collapsible) {
            e.preventDefault();
            // One press does one thing: with text to clear (or a field to
            // close) it stops here, and a Dialog around it stays open.
            e.stopPropagation();
            setValue("");
            setOpen(false);
            // Focus goes to the search button once it's back, not to
            // <body> (the field is out of the tab order when closed).
            focusButton.current = true;
            e.currentTarget.blur();
            return;
          }
          // ↓ steps from the search into the rows.
          if (e.key !== "ArrowDown" || e.altKey || e.metaKey || e.ctrlKey) return;
          if ((table as Partial<DataTableExtras>).focusFirstRow?.()) e.preventDefault();
        }}
        // The text starts after the icon and an 8px gap (6px compact).
        // Ghost, like the toolbar's buttons: no hairline at rest, the hover
        // fill on hover, and the fill held while focused so the field still
        // shows where typing goes. Closed, it's out of sight under the
        // button.
        className={cn(
          compact ? "pl-[28px]" : "pl-9",
          "border-transparent focus:border-transparent aria-invalid:focus:border-transparent focus:bg-hover focus:hover:bg-hover",
          !expanded && "pointer-events-none opacity-0"
        )}
      />
    </motion.span>
  );
}

// ── useUndoableRows ──────────────────────────────────────

interface UndoStep<T> {
  /** What the step did, for an Undo toast: "Deleted 3 rows". */
  label: string;
  before: T[];
  after: T[];
  /** Edits to one cell, typed in a burst, merge into one step. */
  mergeKey?: string;
  at: number;
}

interface UseUndoableRowsOptions<T> {
  /** A row's id, as getRowId gives it to the table. */
  getId: (row: T) => string;
  /** Steps kept to undo. @default 100 */
  limit?: number;
}

// A cell's keystrokes within this long of each other undo as one step.
const MERGE_MS = 1000;

/** Rows you can change and take back: every change through it is a step
 *  that undo reverses and redo plays again. A cell typed in a burst is one
 *  step, so ⌘Z takes back the word, not the last letter. Pass `rows` to
 *  useDataTable and `undo` / `redo` to DataTable's onUndo / onRedo. */
function useUndoableRows<T>(initial: T[] | (() => T[]), { getId, limit = 100 }: UseUndoableRowsOptions<T>) {
  const [state, setState] = useState(() => ({
    rows: typeof initial === "function" ? initial() : initial,
    past: [] as UndoStep<T>[],
    future: [] as UndoStep<T>[],
    // Steps trimmed off the front at `limit`: stepCount keeps counting
    // past it, so a count read before a trim still names its step.
    dropped: 0,
  }));

  const apply = useCallback(
    (label: string, change: (rows: T[]) => T[], mergeKey?: string) =>
      setState((s) => {
        const after = change(s.rows);
        if (after === s.rows) return s;
        const now = Date.now();
        const last = s.past[s.past.length - 1];
        if (mergeKey && last?.mergeKey === mergeKey && now - last.at < MERGE_MS)
          return { ...s, rows: after, past: [...s.past.slice(0, -1), { ...last, after, at: now }], future: [] };
        const step = { label, before: s.rows, after, mergeKey, at: now };
        const past = [...s.past, step];
        const over = Math.max(0, past.length - limit);
        return { rows: after, past: past.slice(over), future: [], dropped: s.dropped + over };
      }),
    [limit]
  );

  const edit = useCallback(
    (id: string, change: Partial<T>, label = "Edited a row") =>
      apply(
        label,
        (rows) => rows.map((r) => (getId(r) === id ? { ...r, ...change } : r)),
        // One cell's burst merges: the same row and the same fields.
        `${id}:${Object.keys(change).sort().join(",")}`
      ),
    [apply, getId]
  );

  const remove = useCallback(
    (ids: readonly string[], label = `Deleted ${ids.length} ${ids.length === 1 ? "row" : "rows"}`) =>
      apply(label, (rows) => {
        const next = rows.filter((r) => !ids.includes(getId(r)));
        return next.length === rows.length ? rows : next;
      }),
    [apply, getId]
  );

  const insert = useCallback(
    (items: readonly T[], index?: number, label = `Added ${items.length} ${items.length === 1 ? "row" : "rows"}`) =>
      apply(label, (rows) => {
        const at = index === undefined ? rows.length : index;
        return [...rows.slice(0, at), ...items, ...rows.slice(at)];
      }),
    [apply]
  );

  const undo = useCallback(
    () =>
      setState((s) => {
        const step = s.past[s.past.length - 1];
        if (!step) return s;
        return { ...s, rows: step.before, past: s.past.slice(0, -1), future: [step, ...s.future] };
      }),
    []
  );

  // Back to how the rows were with `count` steps behind them: a toast's
  // Undo takes back its own step (and anything done since), not whatever
  // happened last.
  const undoTo = useCallback(
    (count: number) =>
      setState((s) => {
        // `count` is a stepCount: steps ever taken, trimmed ones included.
        // A step trimmed away can't be undone: back as far as there is.
        const at = Math.max(0, count - s.dropped);
        if (at >= s.past.length) return s;
        const undone = s.past.slice(at);
        return { ...s, rows: undone[0].before, past: s.past.slice(0, at), future: [...undone, ...s.future] };
      }),
    []
  );

  const redo = useCallback(
    () =>
      setState((s) => {
        const step = s.future[0];
        if (!step) return s;
        return { ...s, rows: step.after, past: [...s.past, step], future: s.future.slice(1) };
      }),
    []
  );

  // Other rows altogether (another source, a reload): nothing of the old
  // ones is left to go back to.
  const reset = useCallback((rows: T[]) => setState({ rows, past: [], future: [], dropped: 0 }), []);

  return {
    rows: state.rows,
    /** Any change, as one step: `change` gets the rows and returns new ones. */
    apply,
    /** Replaces the rows and forgets the steps: for new data, not a change. */
    reset,
    edit,
    remove,
    insert,
    undo,
    undoTo,
    redo,
    /** Steps taken so far: read it before a change, pass it to undoTo. */
    stepCount: state.dropped + state.past.length,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    /** The step undo would take back, for a toast's text. */
    lastStep: state.past[state.past.length - 1]?.label,
  };
}

// ── DataTableTitle ───────────────────────────────────────

interface DataTableTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  /** The heading level. @default "h1" */
  as?: "h1" | "h2" | "h3";
  /** The table it names: with a selection column, the title steps in to
   *  start where the first data column does (past the 28px column of
   *  boxes), the edge it shares with the table when there are none. */
  table?: TanStackTable<any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- any row type
  size?: SizeVariant;
}

/** The table's heading, on the toolbar's row: the page-title role of the
 *  type scale (28px, 24 compact), semibold. Optional. */
function DataTableTitle({ as: Tag = "h1", table, size, className, style, ...props }: DataTableTitleProps) {
  "use no memo";
  const compact = useSize(size).variant === "compact";
  // Looked up among the columns (getColumn warns about a missing id).
  const gutter = table ? leadingGutter(table) : undefined;
  return (
    <Tag
      data-slot="data-table-title"
      className={cn(
        typeClass("display", compact ? "compact" : "default"),
        "text-foreground",
        gutter,
        className
      )}
      style={{ fontVariationSettings: fontWeights.semibold, ...style }}
      {...props}
    />
  );
}

// ── DataTableFilters ─────────────────────────────────────

/** A day as "YYYY-MM-DD", from a Date (its local day) or a string that
 *  starts with one. */
function dayOf(value: unknown): string | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : toIsoDay(value);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return undefined;
}

/** The filterFn every column gets by default: it reads the shapes
 *  DataTableFilters sets (and a plain string, "contains"). An empty filter
 *  keeps every row, so a chip being filled in hides nothing yet. */
function dataTableFilterFn<TData>(row: Row<TData>, columnId: string, filter: DataTableFilterValue) {
  const value = row.getValue(columnId);
  if (filter == null) return true;
  if (typeof filter === "string" || filter.kind === "text") {
    const op = typeof filter === "string" ? "contains" : (filter.op ?? "contains");
    const text = (Array.isArray(value) ? value.join(" ") : String(value ?? "")).trim().toLowerCase();
    if (op === "is empty") return text === "";
    if (op === "is not empty") return text !== "";
    const query = (typeof filter === "string" ? filter : filter.query).trim().toLowerCase();
    // A condition with nothing typed yet hides nothing.
    if (!query) return true;
    if (op === "is") return text === query;
    if (op === "is not") return text !== query;
    if (op === "does not contain") return !text.includes(query);
    if (op === "starts with") return text.startsWith(query);
    if (op === "ends with") return text.endsWith(query);
    return text.includes(query);
  }
  if (filter.kind === "options") {
    if (filter.values.length === 0) return true;
    const have = Array.isArray(value) ? value.map(String) : [String(value ?? "")];
    const any = have.some((v) => filter.values.includes(v));
    return filter.op === "is not" ? !any : any;
  }
  if (filter.kind === "number") {
    if (filter.min === undefined && filter.max === undefined) return true;
    if (value === null || value === undefined || value === "") return false;
    const n = Number(value);
    if (Number.isNaN(n)) return false;
    return (filter.min === undefined || n >= filter.min) && (filter.max === undefined || n <= filter.max);
  }
  const dateOp = filter.op ?? "between";
  const bound = dateOp === "before" ? filter.to : dateOp === "after" ? filter.from : filter.from || filter.to;
  if (!bound) return true;
  const day = dayOf(value);
  if (!day) return false;
  if (dateOp === "before") return day < filter.to!;
  if (dateOp === "after") return day > filter.from!;
  return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to);
}

type ResolvedFilter =
  | { type: "text" | "number" | "date" }
  | { type: "options"; options: { value: string; label: string; color?: BadgeColor }[] };

const optionOf = (o: DataTableSelectOption) =>
  typeof o === "string" ? { value: o, label: o } : { value: o.value, label: o.label ?? o.value, color: o.color };

/** How a column filters: its `meta.filter`, else its editor, else what its
 *  values look like. */
function filterOf<TData>(table: TanStackTable<TData>, column: Column<TData, unknown>): ResolvedFilter | null {
  const meta = column.columnDef.meta;
  if (meta?.filter === false) return null;
  if (meta?.filter) {
    return typeof meta.filter === "string"
      ? { type: meta.filter }
      : { type: "options", options: meta.filter.options.map(optionOf) };
  }
  const editor = meta?.editor;
  if (editor) {
    const type = editorType(editor);
    if (type === "select" && typeof editor === "object" && "options" in editor && editor.options)
      return { type: "options", options: (editor.options as readonly DataTableSelectOption[]).map(optionOf) };
    if (type === "tags" && typeof editor === "object" && "options" in editor && editor.options?.length)
      return { type: "options", options: (editor.options as readonly string[]).map(optionOf) };
    if (type === "number" || type === "date") return { type };
    if (type === "text") return { type: "text" };
  }
  // Read from the data through the accessor, not a row model: building a
  // row model here, in a part that renders before DataTable, arms
  // TanStack's page reset during hydration and fires it on a table that
  // hasn't mounted yet.
  const accessor = column.accessorFn;
  if (!accessor) return { type: "text" };
  const values = table.options.data
    .slice(0, 500)
    .map((original, i) => accessor(original, i))
    .filter((v) => v !== null && v !== undefined && v !== "");
  if (values.length === 0) return { type: "text" };
  if (values.every((v) => typeof v === "number")) return { type: "number" };
  // True or false: two options to pick from. As text it could only match
  // "true" and "false", never the Yes and No a cell shows for them.
  if (values.every((v) => typeof v === "boolean"))
    return { type: "options", options: [{ value: "true", label: "Yes" }, { value: "false", label: "No" }] };
  if (values.every((v) => dayOf(v) !== undefined)) return { type: "date" };
  const flat = values.flatMap((v) => (Array.isArray(v) ? v : [v]));
  if (flat.every((v) => typeof v === "string")) {
    const distinct = [...new Set(flat as string[])];
    // A few values, each repeated: a set to pick from rather than text.
    if (distinct.length <= 12 && distinct.length < flat.length)
      return { type: "options", options: distinct.sort().map((v) => ({ value: v, label: v })) };
  }
  return { type: "text" };
}

const emptyFilter = (type: ResolvedFilter["type"]): DataTableFilterValue =>
  type === "options"
    ? { kind: "options", values: [] }
    : type === "number"
      ? { kind: "number" }
      : type === "date"
        ? { kind: "date" }
        : { kind: "text", query: "" };

interface DataTableFiltersProps<TData> {
  table: TanStackTable<TData>;
  size?: SizeVariant;
  className?: string;
}

/** The table's filters, read from its state: the ones set (DataTableFilters
 *  chips) and every column that can filter, with its kind. The kinds are
 *  read again only when the data or the columns change. */
function useFilters<TData>(table: TanStackTable<TData>) {
  "use no memo";
  const data = table.options.data;
  const defs = table.options.columns;
  const kinds = useMemo(
    () => new Map(table.getAllLeafColumns().map((c) => [c.id, filterOf(table, c)] as const)),
    // table is a new view on every state change; the kinds follow data and defs.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- table changes every state; kinds follow data and defs
    [data, defs]
  );
  const active = table
    .getState()
    .columnFilters.filter((f) => typeof f.value === "object" && f.value !== null && "kind" in f.value);
  const filterable = table
    .getAllLeafColumns()
    .filter((c) => c.accessorFn !== undefined && c.getCanFilter())
    .map((column) => ({ column, filter: kinds.get(column.id) ?? filterOf(table, column) }))
    .filter((c): c is { column: Column<TData, unknown>; filter: ResolvedFilter } => c.filter !== null);
  return { active, filterable };
}

/** An icon button that adds a filter: its menu lists the columns that can
 *  filter, with a search on top, and a pick adds that column's chip to
 *  DataTableFilterChips with its editor open. Once filters are set (and a
 *  chips row is there to show them) the button toggles that row instead:
 *  pressed while the chips show, with a dot while they are tucked away, so
 *  filters that still apply are never out of sight unmarked. The row's own
 *  + adds the next filter. */
function DataTableFilters<TData>({
  table,
  size,
  className,
  add = false,
}: DataTableFiltersProps<TData> & {
  /** The chips row's own button: a + that adds one more filter, gone once
   *  every column that can filter has one. */
  add?: boolean;
}) {
  "use no memo";
  const icons = useIcons();
  const FilterIcon = add ? icons.plus : icons.filter;
  const compact = useSize(size).variant === "compact";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { active, filterable } = useFilters(table);
  const available = filterable.filter(({ column }) => !active.some((f) => f.id === column.id));
  const q = query.trim().toLowerCase();
  const matches = available.filter(({ column }) => columnLabel(column).toLowerCase().includes(q));
  const label = add ? "Add filter" : "Filter";
  if (add && available.length === 0) return null;
  const extras = table as Partial<DataTableExtras>;
  const hidden = !!extras.filtersHidden;
  if (!add && active.length > 0 && extras.canOpenFilter?.()) {
    const count = `${active.length} ${active.length === 1 ? "filter" : "filters"}`;
    return (
      <Tooltip content={hidden ? `Show ${count}` : "Hide filters"}>
        <span data-slot="data-table-filters" className={cn("relative inline-flex", className)}>
          <Button
            variant="ghost"
            size={compact ? "icon-compact" : "icon"}
            aria-label="Filters"
            aria-pressed={!hidden}
            active={!hidden}
            onClick={() => extras._pressFiltersHidden?.(!hidden)}
          >
            <FilterIcon />
          </Button>
          {hidden && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full bg-[var(--fluid-accent,#6B97FF)]"
            />
          )}
        </span>
      </Tooltip>
    );
  }

  return (
    // The tooltip's trigger is a wrapper, so the button stays the menu's.
    <Tooltip content={label} forceOpen={open ? false : undefined}>
      <span data-slot="data-table-filters" className={cn("inline-flex", className)}>
        <DropdownMenu
          size={size}
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setQuery("");
          }}
        >
          <DropdownTrigger
            render={
              <Button
                variant="ghost"
                size={compact ? "icon-compact" : "icon"}
                aria-label={label}
                disabled={available.length === 0}
              >
                <FilterIcon />
              </Button>
            }
          />
          <DropdownContent align={add ? "start" : "end"} className="w-56">
            <DropdownSearch value={query} onValueChange={setQuery} placeholder="Filter by…" />
            {matches.map(({ column }, i) => (
              <MenuItem
                key={column.id}
                index={i}
                icon={column.columnDef.meta?.icon}
                label={columnLabel(column)}
                onSelect={() => (table as Partial<DataTableExtras>).openFilter?.(column.id)}
              />
            ))}
            {matches.length === 0 && <DropdownEmpty>No columns match</DropdownEmpty>}
          </DropdownContent>
        </DropdownMenu>
      </span>
    </Tooltip>
  );
}

/** What a revealed row tells the items in it as they mount. */
const RowRevealContext = createContext<{
  /** The item mounts with its row, not into a row already there. */
  withRow: () => boolean;
  /** The page's first render: the row and its items are simply there. */
  still: () => boolean;
} | null>(null);
/** How long a new item's own popup should wait: until the item is in. */
const RevealWaitContext = createContext(0);

// An item coming in: the library's enter (fade, a touch of blur clearing,
// a slight scale up from its leading edge).
const ITEM_SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)" };
const ITEM_HIDDEN = { opacity: 0, scale: 0.96, filter: "blur(4px)" };
// Items that arrive with their row come in left to right, 40ms apart, the
// last ones together: five take no longer than three.
const ITEM_STAGGER = 0.04;
const ITEM_STAGGER_CAP = 0.08;
// Items that arrive with their row wait for it to open most of the way:
// the row is not clipped, and an item showing sooner sat over the table's
// header while that was still sliding out from under it. (Clipped
// instead, the items were cut off by the row's edge as they came in.)
const ITEM_ROW_WAIT = 0.06;
// A new item's popup opens once the item has landed.
const ITEM_POPUP_WAIT = 150;

/** A row above the table that comes and goes (the filter chips). The row
 *  only makes room: its height springs open from 0 and back, measured
 *  rather than "auto", with the parent's gap folded in so the table below
 *  glides instead of jumping. What is in it enters on its own (RevealItem),
 *  and blurs out as the row closes. On the page's first render it is
 *  simply there. */
function RowReveal({ show, children }: { show: boolean; children: ReactNode }) {
  return <AnimatePresence initial={false}>{show && <RowRevealPart key="row">{children}</RowRevealPart>}</AnimatePresence>;
}

function RowRevealPart({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [isPresent, safeToRemove] = usePresence();
  const initial = useContext(PresenceContext)?.initial;
  const reduceMotion = useReducedMotion();
  // Whether the row has been through its first commit: items rendered
  // before it has are arriving with the row.
  const mounted = useRef(false);
  const items = useMemo(
    () => ({ withRow: () => !mounted.current, still: () => !mounted.current && initial === false }),
    [initial]
  );
  useLayoutEffect(() => {
    mounted.current = true;
    const el = ref.current;
    if (!el) return;
    if (isPresent && initial === false) return;
    const gap = Number.parseFloat(getComputedStyle(el.parentElement ?? el).rowGap) || 0;
    const height = el.offsetHeight;
    const clear = () => {
      el.style.height = "";
      el.style.marginTop = "";
      el.style.overflow = "";
      el.style.opacity = "";
    };
    if (reduceMotion) {
      const fade = animate(el, { opacity: isPresent ? [0, 1] : 0 }, { duration: 0.12 });
      if (!isPresent) fade.then(() => safeToRemove?.());
      return () => fade.stop();
    }
    // Never clipped: the items time themselves to the room (they come in
    // once it is there, and are gone before it closes).
    // The start, set before this frame paints: animate() only applies its
    // first keyframe on the next one, which showed the row whole for a frame.
    if (isPresent) {
      el.style.height = "0px";
      el.style.marginTop = `${-gap}px`;
    }
    const run = isPresent
      ? animate(el, { height: [0, height], marginTop: [-gap, 0] }, { ...spring.moderate })
      : // The room closes once the items have gone (their 60ms, below).
        animate(el, { height: [height, 0], marginTop: [0, -gap] }, { ...spring.moderate, ...spring.moderate.exit, delay: spring.fast.exit.duration });
    // Leaving, the items go together, no stagger, and first: on the fast
    // tier's exit, so they are gone before the table reaches them.
    const parts = isPresent ? [] : Array.from(el.querySelectorAll<HTMLElement>("[data-reveal-item] > *"));
    const out = parts.length
      ? animate(parts, { opacity: 0, filter: "blur(4px)" }, { ...spring.fast.exit, ease: "easeIn" })
      : null;
    run.then(() => (isPresent ? clear() : safeToRemove?.()));
    // Stopped early (a re-run, Strict Mode's double effect): back to its
    // natural size, so the next run measures the real height.
    return () => {
      run.stop();
      out?.stop();
      if (isPresent) clear();
    };
  }, [isPresent]); // eslint-disable-line react-hooks/exhaustive-deps -- runs as it enters and as it leaves
  return (
    <RowRevealContext.Provider value={items}>
      {/* The items answer to the row, not to its presence: left under it,
          each one's own exit joined the row's and the row, waiting on
          them, never left the page. They go out with the row above. */}
      <PresenceContext.Provider value={null}>
        <div ref={ref}>{children}</div>
      </PresenceContext.Provider>
    </RowRevealContext.Provider>
  );
}

/** One thing in a revealed row (a chip, the + after them). It enters on
 *  its own when it arrives, with its row or into one already there, and
 *  blurs out when removed (inside an AnimatePresence). The outer box is
 *  the one that slides when its neighbors come and go; the inner one
 *  carries the enter, so the two never write the same transform. */
const RevealItem = forwardRef<
  HTMLSpanElement,
  { id: string; order?: number; /** What closes the row (the +): one step after the last item. */ after?: boolean; children: ReactNode }
>(
  function RevealItem({ id, order = 0, after = false, children }, ref) {
    const row = useContext(RowRevealContext);
    const reduceMotion = useReducedMotion();
    // Read once, as it mounts.
    const [start] = useState(() => ({ still: !row || row.still(), withRow: !!row?.withRow() }));
    // The cap holds for the items; what closes the row still comes one
    // step after the last of them, so it reads as the end of the run.
    const stagger = after
      ? Math.min(Math.max(order - 1, 0) * ITEM_STAGGER, ITEM_STAGGER_CAP) + ITEM_STAGGER
      : Math.min(order * ITEM_STAGGER, ITEM_STAGGER_CAP);
    const delay = start.withRow ? ITEM_ROW_WAIT + stagger : 0;
    const [landed, setLanded] = useState(start.still);
    return (
      <span ref={ref} data-reveal-item={id} className="inline-flex min-w-0 max-w-full">
        <motion.span
          className="inline-flex min-w-0 max-w-full origin-left"
          initial={start.still || reduceMotion ? false : ITEM_HIDDEN}
          animate={ITEM_SHOWN}
          exit={reduceMotion ? { opacity: 0 } : { ...ITEM_HIDDEN, transition: { ...spring.moderate.exit, ease: "easeIn" } }}
          transition={{ ...spring.moderate, delay }}
          onAnimationComplete={() => setLanded(true)}
        >
          <RevealWaitContext.Provider value={landed || reduceMotion ? 0 : ITEM_POPUP_WAIT + delay * 1000}>
            {children}
          </RevealWaitContext.Provider>
        </motion.span>
      </span>
    );
  }
);

/** The filters set on the table, one chip each (the column, what it
 *  matches, the value, and × to remove it), on a row of their own between
 *  the toolbar and the table, ended by a + that adds one more. Renders
 *  nothing while no filter is set. Each
 *  column filters by its kind (see `meta.filter`): text it contains,
 *  options to pick, a number range, or a range of days. */
function DataTableFilterChips<TData>({
  table,
  size,
  className,
  children,
}: DataTableFiltersProps<TData> & {
  /** Actions about the table's state (a Save view button), right after
   *  the + that adds a filter. They ride the row and never bring it: with
   *  no filter set the row stays away, whatever else changed (a moved or
   *  hidden column, a sort), so reordering a column doesn't push the table
   *  down under a lone + and a button. */
  children?: ReactNode;
}) {
  "use no memo";
  const compact = useSize(size).variant === "compact";
  const { active, filterable } = useFilters(table);
  const extras = table as Partial<DataTableExtras>;
  const request = extras.filterRequest ?? null;
  const register = extras._registerChips;
  useEffect(() => {
    register?.(true);
    return () => register?.(false);
  }, [register]);
  // Tucked away by its button (DataTableFilters). With no filter left
  // there is nothing to tuck: the next one shows.
  const hidden = !!extras.filtersHidden;
  const setHidden = extras.setFiltersHidden;
  const none = active.length === 0;
  useEffect(() => {
    if (none && hidden) setHidden?.(false);
  }, [none, hidden, setHidden]);

  const set = (column: Column<TData, unknown>, value: DataTableFilterValue | undefined) => {
    column.setFilterValue(value);
    table.setPageIndex(0);
  };
  // Past a selection column, the row steps in with the title, to the first
  // data column's text.
  const gutter = leadingGutter(table);

  // A chip added or removed: the ones after it, and the +, slide to their
  // new places from where they were (offsets, which ignore transforms).
  const rowRef = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<string, { left: number; top: number }>());
  const reduceMotion = useReducedMotion();
  const order = active.map((f) => f.id).join("\n");
  const lastOrder = useRef(order);
  // Read on every commit, so the places are the ones just before a change
  // (a chip's own width springs as its value changes, and what follows it
  // moves with it); only a change to which chips there are slides anything.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const before = places.current;
    const next = new Map<string, { left: number; top: number }>();
    places.current = next;
    const changed = lastOrder.current !== order;
    lastOrder.current = order;
    if (!row) return;
    row.querySelectorAll<HTMLElement>("[data-reveal-item]").forEach((el) => {
      // One on its way out is out of the flow, where it was.
      if (el.dataset.motionPopId !== undefined) return;
      const at = { left: el.offsetLeft, top: el.offsetTop };
      next.set(el.dataset.revealItem!, at);
      const old = before.get(el.dataset.revealItem!);
      if (!changed || !old || reduceMotion) return;
      const dx = old.left - at.left;
      const dy = old.top - at.top;
      if (!dx && !dy) return;
      // The start, set before this frame paints: animate() applies its
      // first keyframe on the next one, which showed it in place for a frame.
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      animate(el, { x: [dx, 0], y: [dy, 0] }, spring.moderate).then(() => {
        el.style.transform = "";
      });
    });
  });

  return (
    <RowReveal show={active.length > 0 && !hidden}>
      <div
        ref={rowRef}
        data-slot="data-table-filter-chips"
        // Past a selection column the chips start where the first data
        // column does, 28px in (past the boxes), like the title: the edge
        // they share with the table when there are no boxes.
        // Positioned: a chip on its way out is lifted out of the flow
        // against this box.
        className={cn("relative flex flex-wrap items-center gap-1", gutter, className)}
      >
        {/* One bubble for the row: it glides from chip to chip. */}
        <TooltipGroup>
          {/* popLayout: a removed chip leaves the flow at once and blurs
              out where it was, while the rest slide into its room. */}
          <AnimatePresence mode="popLayout">
            {active.flatMap((f, i) => {
              const entry = filterable.find(({ column }) => column.id === f.id);
              if (!entry) return [];
              // The chip asked for opens its editor; the count remounts it if it
              // was already there.
              const asked = request?.id === f.id;
              return [
                <RevealItem key={f.id} id={f.id} order={i}>
                  <FilterChip
                    key={asked ? `${f.id}:${request.n}` : f.id}
                    label={columnLabel(entry.column)}
                    filter={entry.filter}
                    value={f.value as Exclude<DataTableFilterValue, string>}
                    autoOpen={asked}
                    compact={compact}
                    size={size}
                    onChange={(value) => set(entry.column, value)}
                    onRemove={() => set(entry.column, undefined)}
                  />
                </RevealItem>,
              ];
            })}
          </AnimatePresence>
          {/* After the chips: the + ends the run. (Its id starts with a
              space, as the one after it: no column's id can be the same.) */}
          <RevealItem id=" add" order={active.length} after>
            <DataTableFilters table={table} size={size} add />
          </RevealItem>
        </TooltipGroup>
        {children && (
          <RevealItem id=" more" order={active.length} after>
            {children}
          </RevealItem>
        )}
      </div>
    </RowReveal>
  );
}

interface FilterChipProps {
  label: string;
  filter: ResolvedFilter;
  value: Exclude<DataTableFilterValue, string>;
  autoOpen: boolean;
  compact: boolean;
  size?: SizeVariant;
  onChange: (value: DataTableFilterValue) => void;
  onRemove: () => void;
}

// A chip's field: the chip's own text on no fill, so the chip reads as one
// phrase ("Name contains ada").
const CHIP_FIELD =
  "min-w-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none";

/** A Badge's dot in the Badge's own colors (gray reads as the muted
 *  foreground there too), for menus listing badge values. */
function BadgeDot({ color }: { color: BadgeColor }) {
  return (
    <span
      aria-hidden
      className="size-[7px] shrink-0 rounded-full"
      style={{ backgroundColor: color === "gray" ? "var(--muted-foreground)" : badgeColors[color] }}
    />
  );
}

/** Ranges a date filter offers beside its calendar, ending today. Made
 *  when the chip renders (a chip only exists after a click, so never on
 *  the server). */
function datePresets() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const back = (days: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return [
    { label: "Today", range: { from: today, to: today } },
    { label: "Last 7 days", range: { from: back(6), to: today } },
    { label: "Last 30 days", range: { from: back(29), to: today } },
    { label: "This month", range: { from: new Date(today.getFullYear(), today.getMonth(), 1), to: today } },
    { label: "Last 3 months", range: { from: new Date(today.getFullYear(), today.getMonth() - 3, today.getDate()), to: today } },
    { label: "This year", range: { from: new Date(today.getFullYear(), 0, 1), to: today } },
  ];
}

/** One filter: "Status is Active, Invited ×". */
function FilterChip({ label, filter, value, autoOpen, compact, size, onChange, onRemove }: FilterChipProps) {
  const icons = useIcons();
  const X = icons.x;
  const shape = useShape();
  const sizeClasses = useSize(size);
  // A chip that is still coming in opens its editor once it has landed,
  // not while it moves.
  const wait = useContext(RevealWaitContext);
  const [open, setOpen] = useState(autoOpen && wait === 0);
  useEffect(() => {
    if (!autoOpen || wait === 0) return;
    const id = setTimeout(() => setOpen(true), wait);
    return () => clearTimeout(id);
    // Once, as it mounts: the wait ends when the chip lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);
  const [typing, setTyping] = useState(false);
  // The DatePicker field's recipe: a hairline box, its parts 2px inside
  // with corners nested in its radius (8 - 3 = 5px, 20 - 3 = 17px), and one
  // fluid hover gliding between the filter and its ×.
  const boxRef = useRef<HTMLSpanElement>(null);
  const hover = useFluidHover(boxRef, { axis: "x", gapClick: false });
  const { registerItem } = hover;
  // Three stops for the gliding fill: the word (when it's a menu), the
  // value, and the ×. Registered from ref objects after mount: a callback
  // ref passed through a menu trigger or a tooltip is a new function each
  // render, which unregistered and registered the stop on every render and
  // dropped the fill.
  const verbRef = useRef<HTMLButtonElement>(null);
  const valueRef = useRef<HTMLElement>(null);
  const clearRef = useRef<HTMLButtonElement>(null);
  useRegisterFluidHoverItem(registerItem, 0, verbRef);
  useRegisterFluidHoverItem(registerItem, 1, valueRef);
  useRegisterFluidHoverItem(registerItem, 2, clearRef);
  // The parts' own width, read as it changes: the box springs to it (plus
  // its 1px border and 2px inset on each side).
  const contentRef = useRef<HTMLSpanElement>(null);
  const [contentWidth, setContentWidth] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setContentWidth(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const innerRadius = { rounded: "rounded-[5px]", pill: "rounded-[17px]", sharp: "rounded-none" }[shape.variant];
  const segment = cn(
    "relative z-[1] inline-flex h-full min-w-0 items-center gap-1 outline-none",
    // 4px around the word and the value (the × keeps its square).
    "px-1",
    "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]",
    // The part whose menu is open stays pressed until it closes, as any
    // trigger does: the pointer has left it for the menu.
    "transition-[background-color] duration-80 aria-expanded:bg-active",
    innerRadius
  );

  let op: string;
  let control: ReactNode;
  // The date filter's word is a menu of its own (between, before, after).
  let opControl: ReactNode = null;
  if (value.kind === "text") {
    const textOp = value.op ?? "contains";
    op = textOp;
    opControl = (
      <OpMenu
        triggerRef={verbRef}
        className={segment}
        label={label}
        word={textOp}
        size={size}
        ops={TEXT_OPS}
        current={textOp}
        onPick={(next) => onChange({ ...value, op: next as DataTableTextOp })}
      />
    );
    // "Is empty" and "is not empty" need no text.
    control = textOp === "is empty" || textOp === "is not empty" ? null : (
      <input
        aria-label={`${label} ${textOp}`}
        autoFocus={autoOpen}
        value={value.query}
        placeholder="text"
        onChange={(e) => onChange({ ...value, query: e.target.value })}
        // Hugs what's typed (the placeholder when empty).
        className={cn(CHIP_FIELD, sizeClasses.field, "[field-sizing:content] max-w-48 min-w-6")}
      />
    );
  } else if (value.kind === "number") {
    op = "from";
    const num = (raw: string) => (raw === "" || Number.isNaN(Number(raw)) ? undefined : Number(raw));
    control = (
      <span className="flex items-center gap-1">
        <input
          type="number"
          inputMode="decimal"
          aria-label={`${label} from`}
          autoFocus={autoOpen}
          value={value.min ?? ""}
          placeholder="min"
          onChange={(e) => onChange({ ...value, min: num(e.target.value) })}
          className={cn(CHIP_FIELD, sizeClasses.field, "[field-sizing:content] max-w-24 min-w-4")}
        />
        <span className="text-muted-foreground">to</span>
        <input
          type="number"
          inputMode="decimal"
          aria-label={`${label} to`}
          value={value.max ?? ""}
          placeholder="max"
          onChange={(e) => onChange({ ...value, max: num(e.target.value) })}
          className={cn(CHIP_FIELD, sizeClasses.field, "[field-sizing:content] max-w-24 min-w-4")}
        />
      </span>
    );
  } else if (value.kind === "date") {
    const dateOp = value.op ?? "between";
    op = dateOp;
    const single = dateOp === "before" ? value.to : dateOp === "after" ? value.from : undefined;
    const range =
      value.from || value.to
        ? { from: value.from ? toDate(value.from) : undefined, to: value.to ? toDate(value.to) : undefined }
        : undefined;
    // Changing the word keeps the day: "between" starts its range there.
    const setOp = (next: "between" | "before" | "after") => {
      const day = single ?? value.from ?? value.to;
      onChange(
        next === "before"
          ? { kind: "date", op: next, to: day }
          : next === "after"
            ? { kind: "date", op: next, from: day }
            : { kind: "date", op: next, from: day }
      );
    };
    opControl = (
      <OpMenu
        triggerRef={verbRef}
        className={segment}
        label={label}
        word={dateOp}
        size={size}
        ops={["between", "before", "after"]}
        current={dateOp}
        onPick={(next) => setOp(next as "between" | "before" | "after")}
      />
    );
    control =
      dateOp === "between" ? (
        <DatePicker
          mode="range"
          variant="ghost"
          size={size}
          presets={datePresets()}
          aria-label={`${label} between`}
          value={range}
          placeholder="any day"
          // The chip springs to its content: no room held for a longer date.
          // Typed like the text chips' values, or picked.
          fitLabel
          typeable
          onValueChange={(next) =>
            onChange({
              kind: "date",
              op: "between",
              from: next?.from ? toIsoDay(next.from) : undefined,
              to: next?.to ? toIsoDay(next.to) : undefined,
            })
          }
          // The chip's inner row, like its other parts: 2px inside its
          // border, so the date's fill sits where the word's does.
          className="h-full min-w-0"
        />
      ) : (
        <DatePicker
          variant="ghost"
          size={size}
          aria-label={`${label} ${dateOp}`}
          value={single ? toDate(single) : undefined}
          placeholder="any day"
          fitLabel
          typeable
          onValueChange={(next) => {
            const day = next instanceof Date ? toIsoDay(next) : undefined;
            onChange(dateOp === "before" ? { kind: "date", op: "before", to: day } : { kind: "date", op: "after", from: day });
          }}
          // The chip's inner row, like its other parts: 2px inside its
          // border, so the date's fill sits where the word's does.
          className="h-full min-w-0"
        />
      );
  } else {
    const negate = value.op === "is not";
    const many = value.values.length > 1;
    op = negate ? (many ? "is none of" : "is not") : many ? "is any of" : "is";
    const options = filter.type === "options" ? filter.options : [];
    const picked = options.filter((o) => value.values.includes(o.value));
    const toggle = (v: string) =>
      onChange({
        ...value,
        values: value.values.includes(v) ? value.values.filter((x) => x !== v) : [...value.values, v],
      });
    opControl = (
      <OpMenu
        triggerRef={verbRef}
        className={segment}
        label={label}
        word={op}
        size={size}
        ops={["is", "is not"]}
        current={negate ? "is not" : "is"}
        onPick={(next) => onChange({ ...value, op: next as "is" | "is not" })}
      />
    );
    control = (
      <>
      <DropdownMenu size={size} open={open} onOpenChange={setOpen}>
        <DropdownTrigger
          render={
            <button
              ref={valueRef as RefObject<HTMLButtonElement>}
              type="button"
              aria-label={`${label} ${op} ${picked.length ? picked.map((o) => o.label).join(", ") : "any"}`}
              className={cn(segment, "max-w-56 cursor-pointer")}
            >
              {/* One value reads in full, cut short when it's long; more
                  read as their dots and a count, so the chip keeps its
                  width. */}
              <span className={cn("flex min-w-0 items-center gap-1.5", picked.length ? "text-foreground" : "text-muted-foreground")}>
                {picked.length === 0 && "any"}
                {picked.length === 1 && (
                  <>
                    {picked[0].color && <BadgeDot color={picked[0].color} />}
                    <span className="min-w-0 truncate">{picked[0].label}</span>
                  </>
                )}
                {picked.length > 1 && (
                  <>
                    {picked.some((o) => o.color) && (
                      <span className="flex shrink-0 items-center -space-x-0.5">
                        {picked.slice(0, 4).map((o) => (o.color ? <BadgeDot key={o.value} color={o.color} /> : null))}
                      </span>
                    )}
                    <span className="shrink-0 whitespace-nowrap">{picked.length} items</span>
                  </>
                )}
              </span>
            </button>
          }
        />
        <DropdownContent
          className="w-48"
          checkedIndices={options.flatMap((o, i) => (value.values.includes(o.value) ? [i] : []))}
        >
          {options.map((o, i) => (
            <MenuItem
              key={o.value}
              index={i}
              label={o.label}
              // Options with a Badge color show its dot, as the cells do.
              leading={o.color ? <BadgeDot color={o.color} /> : undefined}
              checked={value.values.includes(o.value)}
              onSelect={() => toggle(o.value)}
            />
          ))}
        </DropdownContent>
      </DropdownMenu>
      </>
    );
  }

  return (
    // The box springs to its content's measured width as the value
    // changes (a pixel width, never "auto"): its parts sit in a max-content
    // row the box clips while it catches up.
    <motion.span
      ref={boxRef}
      data-slot="data-table-filter"
      className={cn(
        // Field's border: `border-border` at rest, darker only while a text
        // field in it has focus. A menu trigger keeps focus after its menu
        // closes, so focus anywhere in the chip left it dark.
        "relative inline-flex max-w-full items-center overflow-hidden border border-border p-0.5 text-muted-foreground transition-colors duration-80",
        "data-typing:border-foreground/40",
        sizeClasses.control,
        sizeClasses.text,
        shape.input
      )}
      initial={false}
      animate={contentWidth === null ? undefined : { width: contentWidth + 6 }}
      transition={reduceMotion ? { duration: 0 } : spring.moderate}
      data-typing={typing || undefined}
      onFocus={(e) => setTyping(e.target instanceof HTMLInputElement)}
      onBlur={() => setTyping(false)}
      {...hover.handlers}
    >
      <FluidHoverHighlight hover={hover} className={cn("z-0", innerRadius)} />
      <span ref={contentRef} className="inline-flex h-full w-max shrink-0 items-center">
        {/* The column, then the word, the value and the ×, each a stop. */}
        <span className={cn("relative z-[1] shrink-0 whitespace-nowrap text-foreground", compact ? "pl-1.5" : "pl-2")}>
          {label}
        </span>
        {opControl ?? <span className={cn("relative z-[1] shrink-0 whitespace-nowrap", "pl-1")}>{op}</span>}
        {value.kind === "options" ? (
          control
        ) : value.kind === "date" ? (
          // The DatePicker brings its own hover over its dates.
          <span className="relative z-[1] flex h-full min-w-0 items-center">{control}</span>
        ) : (
          // The fields' label: a click anywhere in it types. Kept mounted
          // (hidden while "is empty" needs no text), so its hover stop stays
          // registered.
          <label
            ref={valueRef as RefObject<HTMLLabelElement>}
            className={cn(segment, "cursor-text", !control && "hidden")}
          >
            {control}
          </label>
        )}
        <Tooltip content="Remove filter">
        <button
          ref={clearRef}
          type="button"
          aria-label={`Remove the ${label} filter`}
          onClick={onRemove}
          className={cn(
            "relative z-[1] inline-flex h-full shrink-0 cursor-pointer items-center justify-center text-muted-foreground outline-none hover:text-foreground",
            "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]",
            compact ? "w-6" : "w-7",
            innerRadius
          )}
        >
          <X size={sizeClasses.icon} strokeWidth={1.5} />
        </button>
        </Tooltip>
      </span>
    </motion.span>
  );
}

/** What a filter matches, as a word that opens its own menu: "is" or
 *  "is not", "between", "before" or "after". */
function OpMenu({
  triggerRef,
  className,
  label,
  word,
  ops,
  current,
  size,
  onPick,
}: {
  triggerRef?: RefObject<HTMLButtonElement | null>;
  className?: string;
  label: string;
  word: string;
  ops: readonly string[];
  current: string;
  size?: SizeVariant;
  onPick: (op: string) => void;
}) {
  return (
    <>
    <DropdownMenu size={size}>
      <DropdownTrigger
        render={
          <button
            ref={triggerRef}
            type="button"
            aria-label={`${label}: ${word}`}
            className={cn("shrink-0 cursor-pointer whitespace-nowrap transition-colors duration-80 hover:text-foreground", className)}
          >
            {word}
          </button>
        }
      />
      <DropdownContent align="start" className="w-36" checkedIndex={ops.indexOf(current)}>
        {ops.map((o, i) => (
          <MenuItem
            key={o}
            index={i}
            label={o.charAt(0).toUpperCase() + o.slice(1)}
            checked={o === current}
            onSelect={() => onPick(o)}
          />
        ))}
      </DropdownContent>
    </DropdownMenu>
    </>
  );
}

// ── DataTableViewOptions ─────────────────────────────────

interface DataTableViewOptionsProps<TData> {
  table: TanStackTable<TData>;
  /** The icon button's accessible name, tooltip, and menu title.
   *  @default "Columns" */
  label?: string;
  size?: SizeVariant;
  className?: string;
}

/** A column's name in menus and filters: `meta.label`, a string header,
 *  or its id made readable ("lastActive" reads "Last active"). */
function columnLabel<TData>(column: Column<TData, unknown>) {
  const header = column.columnDef.header;
  if (column.columnDef.meta?.label) return column.columnDef.meta.label;
  if (typeof header === "string") return header;
  const words = column.id.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Every leaf column's id in display order: the saved columnOrder, then
 *  any columns it doesn't name, in definition order (TanStack's rule). */
function columnOrderOf<TData>(table: TanStackTable<TData>) {
  const all = table.getAllLeafColumns().map((c) => c.id);
  const saved = table.getState().columnOrder.filter((id) => all.includes(id));
  return [...saved, ...all.filter((id) => !saved.includes(id))];
}

/** Puts the given columns in this order, leaving every other column (the
 *  selection and action columns, any not listed) in its slot. */
function reorderColumns<TData>(table: TanStackTable<TData>, ids: string[]) {
  const order = drawnOrderOf(table);
  const listed = new Set(ids);
  let next = 0;
  const reordered = order.map((c) => (listed.has(c) ? ids[next++] : c));
  if (reordered.join() === order.join()) return;
  (table as Partial<DataTableExtras>).captureLayout?.();
  setOrderKeepingFrozen(table, reordered);
}

interface ColumnMenuRowProps<TData> {
  column: Column<TData, unknown>;
  index: number;
  onToggle: () => void;
  onMove: (delta: -1 | 1) => void;
  onDragEnd: () => void;
  /** The list a dragged row can't leave. */
  bounds: RefObject<HTMLDivElement | null>;
}

/** One row of the Columns menu: a grip to drag it by, the column's icon and
 *  name, and the check that shows or hides it. Rows spring between places
 *  on spring.fast while one is dragged. */
function ColumnMenuRow<TData>({
  column,
  index,
  onToggle,
  onMove,
  onDragEnd,
  bounds,
}: ColumnMenuRowProps<TData>) {
  const icons = useIcons();
  const Grip = icons["grip-vertical"];
  const controls = useDragControls();
  const y = useMotionValue(0);
  return (
    <Reorder.Item
      as="div"
      value={column.id}
      dragListener={false}
      dragControls={controls}
      style={{ y }}
      onDragEnd={() => {
        // Released, motion would settle the row with its own drag inertia (a
        // 750ms glide on a soft bounce), ignoring `transition`. Taking over
        // the row's y right after puts the drop on spring.fast, like the
        // swaps.
        animate(y, 0, spring.fast);
        onDragEnd();
      }}
      dragMomentum={false}
      // A row stays inside the list: no dragging past the first or last
      // row, and no rubber band beyond them.
      dragConstraints={bounds}
      dragElastic={0}
      // Rows travel one row height as they swap: the fast tier.
      transition={spring.fast}
      className="relative"
      // Capture, so Alt + ↑ / ↓ moves the row before the menu reads the
      // arrow as a move of focus.
      onKeyDownCapture={(e) => {
        if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        e.stopPropagation();
        onMove(e.key === "ArrowUp" ? -1 : 1);
      }}
    >
      <MenuItem
        index={index}
        icon={column.columnDef.meta?.icon}
        label={columnLabel(column)}
        checked={column.getIsVisible()}
        onSelect={onToggle}
        leading={
          <span
            aria-hidden
            onPointerDown={(e) => {
              e.preventDefault();
              controls.start(e);
            }}
            className="-ml-1 flex cursor-grab touch-none items-center text-muted-foreground transition-colors duration-80 hover:text-foreground active:cursor-grabbing"
          >
            <Grip size={14} />
          </span>
        }
      />
    </Reorder.Item>
  );
}

/** A menu that shows and hides columns. Lists every column that has an
 *  accessor and doesn't set `enableHiding: false`. */
function DataTableViewOptions<TData>({
  table,
  label = "Columns",
  size,
  className,
}: DataTableViewOptionsProps<TData>) {
  "use no memo";
  const icons = useIcons();
  const Sliders = icons["sliders-horizontal"];
  const compact = useSize(size).variant === "compact";
  // In the table's display order, so the list reads like the header row.
  const order = drawnOrderOf(table);
  const columns = table
    .getAllLeafColumns()
    .filter((column) => column.accessorFn !== undefined && column.getCanHide())
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  // While a row is dragged, the order lives here and the menu alone
  // re-renders as rows swap; the table takes the new order once, on
  // release (re-laying the whole table on every swap made the drag lag).
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dragOrderRef = useRef<string[] | null>(null);
  const listed = dragOrder
    ? dragOrder.flatMap((id) => columns.filter((c) => c.id === id))
    : columns;
  const commitDrag = () => {
    const ids = dragOrderRef.current;
    dragOrderRef.current = null;
    setDragOrder(null);
    if (ids) reorderColumns(table, ids);
  };
  // Text columns (a `meta.lines` of their own) can be wrapped from here.
  // Hidden ones count too: the switch stays put while columns come and go,
  // so the rows under it never shift under their selection fills.
  const textColumns = columns.filter((column) => column.columnDef.meta?.lines !== undefined);
  const checked = listed.flatMap((column, i) => (column.getIsVisible() ? [i] : []));
  // One switch wraps every text column, or hands each its own lines back
  // (a column that wraps on its own drops to one line).
  const setLines = (table as Partial<DataTableExtras>).setColumnLines;
  const wrapped =
    textColumns.length > 0 && textColumns.every((column) => linesOf(table, column) === "wrap");
  const toggleWrap = () => {
    if (!setLines) return;
    for (const column of textColumns) {
      const own = column.columnDef.meta?.lines;
      if (wrapped) setLines(column.id, own === "wrap" ? 1 : undefined);
      else setLines(column.id, "wrap");
    }
  };

  // Closed while the menu is open: the menu is portalled, but React still
  // carries its pointer events up to the tooltip's wrapper, which would
  // reopen the tooltip over the menu with every move.
  const [open, setOpen] = useState(false);

  return (
    // The tooltip's trigger is a wrapper, not the button, so the button stays
    // the menu's own trigger in either primitive; hover and focus reach the
    // wrapper from it.
    <Tooltip content={label} forceOpen={open ? false : undefined}>
      <span className={cn("inline-flex", className)}>
        <DropdownMenu size={size} open={open} onOpenChange={setOpen}>
          <DropdownTrigger
            render={
              <Button variant="ghost" size={compact ? "icon-compact" : "icon"} aria-label={label}>
                <Sliders />
              </Button>
            }
          />
          <DropdownContent align="end" checkedIndices={checked}>
            {setLines && textColumns.length > 0 && (
              <>
                {/* A setting for the whole table, so it leads the menu. */}
                <Switch
                  label="Wrap text"
                  checked={wrapped}
                  onToggle={toggleWrap}
                  className="w-full flex-row-reverse justify-between px-2"
                />
                <DropdownSeparator />
              </>
            )}
            <DropdownLabel>{label}</DropdownLabel>
            {/* Rows sit in the table's column order and reorder it: drag a
                row by its grip (or Alt + ↑ / ↓ on a focused row) and the
                table's columns follow, live. */}
            <Reorder.Group
              as="div"
              axis="y"
              values={listed.map((column) => column.id)}
              onReorder={(ids: string[]) => {
                dragOrderRef.current = ids;
                setDragOrder(ids);
              }}
              // A real box (not `contents`), so it can bound the drag.
              ref={listRef}
              className="flex flex-col"
            >
              {listed.map((column, i) => (
                <ColumnMenuRow
                  key={column.id}
                  column={column}
                  index={i}
                  bounds={listRef}
                  onDragEnd={commitDrag}
                  onToggle={() => {
                    (table as Partial<DataTableExtras>).captureLayout?.();
                    column.toggleVisibility();
                  }}
                  onMove={(delta) => {
                    const ids = columns.map((c) => c.id);
                    const to = i + delta;
                    if (to < 0 || to >= ids.length) return;
                    [ids[i], ids[to]] = [ids[to], ids[i]];
                    reorderColumns(table, ids);
                  }}
                />
              ))}
            </Reorder.Group>
          </DropdownContent>
        </DropdownMenu>
      </span>
    </Tooltip>
  );
}

// ── DataTableRowActions ──────────────────────────────────

interface DataTableRowActionsProps {
  /** MenuItems, numbered from 0 with `index`. */
  children: ReactNode;
  /** The trigger's accessible name. @default "Row actions" */
  label?: string;
}

/** The ⋯ menu at the end of a row. Its 28px button overhangs the line box
 *  evenly, so the row keeps its height on either step of the ladder. */
function DataTableRowActions({ children, label = "Row actions" }: DataTableRowActionsProps) {
  const icons = useIcons();
  const More = icons["more-horizontal"];
  // Compact toolbar buttons are 28px, centered 14px from the edge; the row
  // button moves 4px out to stay under them (18px at the default step, with
  // rowActionsColumn's padding).
  const compact = useSize().variant === "compact";
  return (
    <span className={cn("flex h-[1lh] items-center justify-end", compact && "-mr-1")}>
      <DropdownMenu>
        <DropdownTrigger
          render={
            // Its ring drawn inside: flush with the cell's edge in compact,
            // an outer ring was cut off by the cell and the scroll box.
            <Button variant="ghost" size="icon-compact" aria-label={label} className="focus-visible:ring-inset">
              <More />
            </Button>
          }
        />
        {/* Short actions: the submenu width, not the 288px default. */}
        <DropdownContent align="end" className="w-56">
          {children}
        </DropdownContent>
      </DropdownMenu>
    </span>
  );
}

/** A ready-made last column for DataTableRowActions, hugging its 28px
 *  button with 4px each side (36px; 32px compact, the button flush right),
 *  so its ⋯ centers on the line the top bar's last button and the
 *  next-page arrow share; never sorted, hidden or resized. Put it last in
 *  your `columns`. */
function rowActionsColumn<TData>(
  items: (row: Row<TData>) => ReactNode,
  { label }: { label?: string } = {}
): ColumnDef<TData> {
  return {
    id: "actions",
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: ACTIONS_WIDTH,
    meta: { className: "w-0 px-1", rowMenu: items },
    cell: ({ row }) => <DataTableRowActions label={label}>{items(row)}</DataTableRowActions>,
  };
}

// ── DataTablePagination ──────────────────────────────────

interface DataTablePaginationProps<TData> {
  table: TanStackTable<TData>;
  /** The choices in the rows-per-page menu; an empty array hides it. The
   *  current page size is always among them. @default [10, 20, 50] */
  pageSizes?: number[];
  size?: SizeVariant;
  className?: string;
}

/** The row count (the page's against the whole, "10 / 35 rows", when
 *  there is more than one page; or the selection, once there is one) on
 *  the left, the page and the previous / next arrows on the right. */
const DEFAULT_PAGE_SIZES = [10, 20, 50];

function DataTablePagination<TData>({
  table,
  pageSizes = DEFAULT_PAGE_SIZES,
  size,
  className,
}: DataTablePaginationProps<TData>) {
  "use no memo";
  const sizeClasses = useSize(size);
  const icons = useIcons();
  const Prev = icons["arrow-left"];
  const Next = icons["arrow-right"];
  const iconSize = sizeClasses.variant === "compact" ? "icon-compact" : "icon";
  const total = table.getFilteredRowModel().rows.length;
  const selected = selectedRows(table.getFilteredSelectedRowModel()).length;
  const pageCount = Math.max(1, table.getPageCount());
  const page = Math.min(table.getState().pagination.pageIndex + 1, pageCount);
  const pageSize = table.getState().pagination.pageSize;
  const sizes = pageSizes.length
    ? [...new Set([...pageSizes, pageSize])].sort((a, b) => a - b)
    : [];

  const bar = (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 tabular-nums text-muted-foreground",
        sizeClasses.text,
        className
      )}
    >
      {/* 8px in, on the selection checkbox's line, like the search icon. */}
      <span aria-live="polite" className="pl-2">
        {selected > 0
          ? `${selected} of ${total} ${total === 1 ? "row" : "rows"} selected`
          : pageCount > 1
            ? // The rows this page shows against the result: "10 / 35 rows".
              `${Math.max(0, Math.min(pageSize, total - (page - 1) * pageSize))} / ${total} rows`
            : `${total} ${total === 1 ? "row" : "rows"}`}
      </span>
      {/* On a narrow bar the two groups wrap as wholes; their words don't. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 whitespace-nowrap">
        {sizes.length > 0 && (
          // A borderless select, so it reads as part of the sentence.
          <span className="flex items-center gap-1">
            Rows per page
            <Select value={String(pageSize)} onValueChange={(v) => table.setPageSize(Number(v))}>
              <SelectTrigger variant="borderless" aria-label="Rows per page" className="w-auto min-w-0 gap-1 px-2" />
              <SelectContent>
                {sizes.map((n, i) => (
                  <SelectItem key={n} value={String(n)} index={i}>
                    {String(n)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </span>
        )}
        <span className="flex items-center gap-1">
          <span>
            Page {page} of {pageCount}
          </span>
          {/* The arrows share one gliding tooltip. */}
          <TooltipGroup>
            <Tooltip content="Previous page">
              <Button
                variant="ghost"
                size={iconSize}
                aria-label="Previous page"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <Prev />
              </Button>
            </Tooltip>
            <Tooltip content="Next page">
              <Button
                variant="ghost"
                size={iconSize}
                aria-label="Next page"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <Next />
              </Button>
            </Tooltip>
          </TooltipGroup>
        </span>
      </div>
    </div>
  );

  return size ? <SizeProvider size={size}>{bar}</SizeProvider> : bar;
}

// ── DataTableSelectionBar ────────────────────────────────

const subscribeNever = () => () => {};

/** How far the bar floats above the table's bottom edge, or the window's. */
const BAR_INSET = 20;

interface DataTableSelectionBarProps<TData> {
  table: TanStackTable<TData>;
  /** The actions its menu lists, or a function that builds them from the
   *  selected rows. Without any, the bar shows the count and the clear
   *  button only. */
  actions?: CommandMenuItemData[] | ((rows: Row<TData>[]) => CommandMenuItemData[]);
  /** The combo that opens the actions while rows are selected. null binds
   *  nothing. @default "mod+k" */
  shortcut?: string | null;
  /** The menu field's placeholder. @default "Act on 3 rows…" */
  placeholder?: string;
  /** Pins the bar to one step of the size ladder. */
  size?: SizeVariant;
  className?: string;
}

/** A bar that floats over the table while rows are selected: how many, an
 *  Actions button that opens a CommandMenu of what to do with them (⌘K),
 *  and a button that clears the selection (Esc). It sits centered on the
 *  table, near the window's bottom edge while the table runs past it, or
 *  its own bottom edge once that's in view, and takes no room in the page. */
function DataTableSelectionBar<TData>({
  table,
  actions,
  shortcut = "mod+k",
  placeholder,
  size,
  className,
}: DataTableSelectionBarProps<TData>) {
  "use no memo";
  const sizeClasses = useSize(size);
  const compact = sizeClasses.variant === "compact";
  const shape = useShape();
  const icons = useIcons();
  const XIcon = icons.x;
  const reduceMotion = useReducedMotion();
  const selected = selectedRows(table.getSelectedRowModel());
  const count = selected.length;
  // The last count shown, so the bar keeps its number while it leaves.
  const [shown, setShown] = useState(count);
  if (count > 0 && count !== shown) setShown(count);
  const items = typeof actions === "function" ? actions(selected) : (actions ?? []);
  const [menuOpen, setMenuOpen] = useState(false);
  const getRoot = (table as Partial<DataTableExtras>).getRootElement;
  // The menu hands focus back to what held it when it opened. That is the
  // Actions button only when it was pressed: from the keyboard (Enter or
  // Space on it), the button is the right place and its ring the right
  // mark. Otherwise (a pointer click, or ⌘K while the button still held
  // focus from an earlier click) the keys belong to the table, and the
  // ring lit on a button nobody went to. Focus goes to the table's row
  // instead (its tab stop, where Tab would enter), or nowhere.
  const actionsRef = useRef<HTMLButtonElement>(null);
  const keyOpened = useRef(false);
  const settleFocus = () => {
    const button = actionsRef.current;
    if (keyOpened.current || !button) return;
    function redirect(e: Event) {
      // Only where focus first lands: later focus is the user's own.
      document.removeEventListener("focusin", redirect, { capture: true });
      if (e.target !== button) return;
      const row = getRoot?.()?.querySelector<HTMLElement>('tbody tr[tabindex="0"]');
      if (row) row.focus({ preventScroll: true });
      else (e.target as HTMLElement).blur();
    }
    // Focus comes back once the dialog has left (its exit animation).
    document.addEventListener("focusin", redirect, { capture: true });
    setTimeout(() => document.removeEventListener("focusin", redirect, { capture: true }), 1000);
  };
  const onMenuOpenChange = (next: boolean) => {
    // Opened by its shortcut, not by the button.
    if (next) keyOpened.current = false;
    else settleFocus();
    setMenuOpen(next);
  };

  // Placed by hand over the table (fixed, so it takes no room and needs no
  // particular parent), written straight to the element on scroll and
  // resize while the bar is up.
  const barRef = useRef<HTMLDivElement>(null);
  // The portal needs document.body: false on the server and in hydration,
  // true once in the browser.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  // The bar is the table's: it shows while the table is on screen (64px of
  // it at least, the bar's own room). A selection made earlier, or one the
  // page starts with, otherwise left a bar floating at the window's bottom
  // for a table scrolled out of sight.
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const root = count > 0 ? getRoot?.() : null;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "0px 0px -64px 0px",
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      // Unknown again until the next selection's observer reports: the
      // table may have left the screen meanwhile, and the old answer
      // would flash the bar for it. This only runs when the selection
      // empties: `getRoot` is one function for the table's life (see
      // useDataTable). A new one per state change re-ran this on every
      // row picked, and the bar went down and came up again each time.
      setInView(false);
    };
  }, [count > 0, getRoot]); // eslint-disable-line react-hooks/exhaustive-deps -- watched while rows are selected
  const up = count > 0 && inView;
  useLayoutEffect(() => {
    if (!up) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      const bar = barRef.current;
      const root = getRoot?.();
      if (!bar || !root) return;
      // A table inside a layer above the page (a dialog, a full-window
      // preview) would hide the bar under that layer: the bar takes the
      // highest z-index among the table's ancestors, plus one.
      let lift = 0;
      for (let el = root.parentElement; el; el = el.parentElement) {
        const z = Number.parseInt(getComputedStyle(el).zIndex, 10);
        if (!Number.isNaN(z)) lift = Math.max(lift, z + 1);
      }
      // Only ever raised: below its own --z-sticky it would slip under the
      // page's sticky bars. Read on every placement, so a table lifted into
      // a layer while the bar is up follows it.
      bar.style.zIndex = "";
      const own = Number.parseInt(getComputedStyle(bar).zIndex, 10) || 0;
      if (lift > own) bar.style.zIndex = String(lift);
      const r = root.getBoundingClientRect();
      // Two places, and the browser holds the bar in each: while the
      // table runs past the window's bottom the bar is fixed there; once
      // the table's bottom is in view the bar sits on it in the page's own
      // coordinates and scrolls with the page. Kept fixed and moved to the
      // table's bottom on each scroll event, it trailed the scroll by a
      // frame and shook up and down. Only the hand-over between the two
      // (where both give the same spot) is placed from the scroll.
      const pinned = r.bottom > window.innerHeight;
      bar.style.position = pinned ? "fixed" : "absolute";
      bar.style.left = `${r.left + r.width / 2 + (pinned ? 0 : window.scrollX)}px`;
      bar.style.top = `${(pinned ? window.innerHeight : r.bottom + window.scrollY) - BAR_INSET}px`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const root = getRoot?.();
    const ro = root ? new ResizeObserver(schedule) : null;
    if (root) ro?.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      ro?.disconnect();
    };
  }, [up, getRoot]);

  const clear = () => {
    setMenuOpen(false);
    table.resetRowSelection();
    selectionAnchors.delete(table.getState);
  };
  const noun = shown === 1 ? "row" : "rows";

  const bar = (
    <AnimatePresence>
      {up && (
        <motion.div
          key="bar"
          ref={barRef}
          // It appears in place, like the library's other floating
          // surfaces: a short rise (8px), a slight scale up from its
          // bottom center, where it is anchored, and a touch of blur
          // clearing. A toast's entrance (a slide by its own height) read
          // as the bar travelling across the rows it floats over. The
          // move springs (spring.moderate); the fade is a short ease-out
          // tween, so the bar doesn't creep the last few percent of its
          // opacity the way a spring would. It leaves the way it came,
          // quicker.
          className="pointer-events-auto fixed z-[var(--z-sticky,30)] origin-bottom -translate-x-1/2 -translate-y-full"
          initial={reduceMotion ? { opacity: 0 } : BAR_HIDDEN}
          animate={BAR_SHOWN}
          exit={
            reduceMotion
              ? { opacity: 0, transition: { type: "tween", ease: "easeOut", ...spring.moderate.exit } }
              : { ...BAR_HIDDEN, transition: { type: "tween", ease: "easeIn", ...spring.moderate.exit } }
          }
          transition={{
            ...spring.moderate,
            opacity: { type: "tween", ease: "easeOut", ...spring.moderate.exit },
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !menuOpen) {
              e.preventDefault();
              clear();
            }
          }}
        >
          <Elevated
            offset={2}
            shadowLevel={3}
            role="toolbar"
            aria-label="Selected rows"
            className={cn(
              "flex items-center whitespace-nowrap",
              // A menu's own insets, 4px around the buttons; the count sits
              // 8px further in than a menu item's label (20px, 18px
              // compact), so it reads with room at the bar's rounded end.
              compact ? "gap-1 p-1 pl-4.5" : "gap-1 p-1 pl-5",
              shape.variant === "sharp" ? "rounded-[1px]" : shape.variant === "pill" ? "rounded-full" : "rounded-xl",
              sizeClasses.text,
              className
            )}
          >
            <span aria-live="polite" className="tabular-nums text-foreground">
              {/* Read as one phrase; the digits that roll are for the eye. */}
              <span className="sr-only">{shown} selected</span>
              <span aria-hidden>
                <RollingCount value={shown} /> selected
              </span>
            </span>
            {items.length > 0 && (
              <Button
                variant="ghost"
                size={compact ? "compact" : "default"}
                ref={actionsRef}
                // detail 0: pressed from the keyboard, not clicked.
                onClick={(e) => {
                  keyOpened.current = e.detail === 0;
                  setMenuOpen(true);
                }}
                aria-keyshortcuts={shortcut ?? undefined}
                // The key caps end the button like a trailing icon does, so
                // it takes Button's own trailing inset (12px, 8px compact)
                // in place of the label's 16px.
                className={cn("ml-1", shortcut && (compact ? "pr-2" : "pr-3"))}
              >
                Actions
                {shortcut && <CommandMenuShortcut keys={shortcut} className="ml-1" />}
              </Button>
            )}
            <Tooltip
              content="Clear selection"
              shortcut="Esc"
            >
              <Button
                variant="ghost"
                size={compact ? "icon-compact" : "icon"}
                aria-label="Clear selection"
                aria-keyshortcuts="Escape"
                onClick={clear}
              >
                <XIcon />
              </Button>
            </Tooltip>
          </Elevated>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {mounted && createPortal(bar, document.body)}
      {items.length > 0 && (
        <CommandMenuDialog
          open={menuOpen}
          onOpenChange={onMenuOpenChange}
          // Bound only while rows are selected, so ⌘K reaches the page's
          // own palette the rest of the time.
          shortcut={count > 0 ? shortcut : null}
          title="Selection actions"
          description={`Actions for the ${shown} selected ${noun}.`}
        >
          <CommandMenu items={items}>
            <CommandMenuInput placeholder={placeholder ?? `Act on ${shown} ${noun}…`} />
            <CommandMenuList>
              <CommandMenuEmpty>No action matches.</CommandMenuEmpty>
            </CommandMenuList>
            <CommandMenuFooter />
          </CommandMenu>
        </CommandMenuDialog>
      )}
    </>
  );
}

// ── Exports ──────────────────────────────────────────────

export {
  useDataTable,
  DataTable,
  DataTableColumnHeader,
  DataTableTitle,
  DataTableSearch,
  DataTableFilters,
  DataTableFilterChips,
  DataTableViewOptions,
  DataTableRowActions,
  DataTablePagination,
  DataTableSelectionBar,
  selectColumn,
  rowHandleColumn,
  rowActionsColumn,
  moveRows,
  useUndoableRows,
};
export type {
  DataTableInstance,
  DataTableEditor,
  DataTableSelectOption,
  DataTableCellEdit,
  DataTableExtras,
  ColumnLines,
  UseDataTableOptions,
  DataTableProps,
  DataTableRowMove,
  DataTableEmpty,
  DataTableColumnHeaderProps,
  DataTableTitleProps,
  DataTableSearchProps,
  DataTableFiltersProps,
  UseUndoableRowsOptions,
  DataTableFilterKind,
  DataTableFilterValue,
  DataTableSearchValue,
  DataTableViewOptionsProps,
  DataTableRowActionsProps,
  DataTablePaginationProps,
  DataTableSelectionBarProps,
};
export type { ColumnDef, TableState } from "@tanstack/react-table";
