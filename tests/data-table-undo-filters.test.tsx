// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useDataTable, useUndoableRows, type ColumnDef } from "@/registry/default/data-table";

// useUndoableRows: each change is a step, a cell typed in a burst is one
// step, and a new change clears redo. useDataTable's default filterFn reads
// the shapes DataTableFilters sets.

type Row = { id: string; name: string; points: number; due: string; tags: string[] };
const ROWS: Row[] = [
  { id: "a", name: "Ada", points: 3, due: "2026-11-12", tags: ["Web"] },
  { id: "b", name: "Kenji", points: 5, due: "2026-11-18", tags: ["API", "Web"] },
  { id: "c", name: "Lena", points: 8, due: "2026-11-21", tags: ["Docs"] },
];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useUndoableRows", () => {
  const setup = () => renderHook(() => useUndoableRows(ROWS, { getId: (r) => r.id }));

  it("undoes and redoes a removal", () => {
    const { result } = setup();
    act(() => result.current.remove(["a", "b"]));
    expect(result.current.rows.map((r) => r.id)).toEqual(["c"]);
    expect(result.current.lastStep).toBe("Deleted 2 rows");
    act(() => result.current.undo());
    expect(result.current.rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(result.current.canRedo).toBe(true);
    act(() => result.current.redo());
    expect(result.current.rows.map((r) => r.id)).toEqual(["c"]);
  });

  it("merges one cell's burst of typing into one step", () => {
    vi.useFakeTimers();
    const { result } = setup();
    for (const name of ["A", "Ad", "Adal"]) {
      act(() => result.current.edit("a", { name }));
      vi.advanceTimersByTime(200);
    }
    act(() => result.current.undo());
    expect(result.current.rows[0].name).toBe("Ada");
    expect(result.current.canUndo).toBe(false);
  });

  it("keeps edits a pause apart as separate steps", () => {
    vi.useFakeTimers();
    const { result } = setup();
    act(() => result.current.edit("a", { name: "Ad" }));
    vi.advanceTimersByTime(1500);
    act(() => result.current.edit("a", { name: "Adele" }));
    act(() => result.current.undo());
    expect(result.current.rows[0].name).toBe("Ad");
  });

  it("clears redo on a new change", () => {
    const { result } = setup();
    act(() => result.current.remove(["a"]));
    act(() => result.current.undo());
    act(() => result.current.insert([{ id: "d", name: "Omar", points: 1, due: "2026-11-01", tags: [] }]));
    expect(result.current.canRedo).toBe(false);
    expect(result.current.rows.map((r) => r.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("the default filterFn", () => {
  const columns: ColumnDef<Row>[] = [
    { accessorKey: "name" },
    { accessorKey: "points" },
    { accessorKey: "due" },
    { accessorKey: "tags" },
  ];
  const ids = (filters: { id: string; value: unknown }[]) => {
    const { result } = renderHook(() =>
      useDataTable({ data: ROWS, columns, getRowId: (r) => r.id, initialState: { columnFilters: filters } })
    );
    return result.current.getRowModel().rows.map((r) => r.id);
  };

  it("reads text, a plain string, options, numbers and days", () => {
    expect(ids([{ id: "name", value: { kind: "text", query: "en" } }])).toEqual(["b", "c"]);
    expect(ids([{ id: "name", value: "ada" }])).toEqual(["a"]);
    expect(ids([{ id: "tags", value: { kind: "options", values: ["Web"] } }])).toEqual(["a", "b"]);
    expect(ids([{ id: "points", value: { kind: "number", min: 4 } }])).toEqual(["b", "c"]);
    expect(ids([{ id: "due", value: { kind: "date", from: "2026-11-13", to: "2026-11-20" } }])).toEqual(["b"]);
  });

  it("reads is not, before and after", () => {
    expect(ids([{ id: "tags", value: { kind: "options", op: "is not", values: ["Web"] } }])).toEqual(["c"]);
    expect(ids([{ id: "due", value: { kind: "date", op: "before", to: "2026-11-18" } }])).toEqual(["a"]);
    expect(ids([{ id: "due", value: { kind: "date", op: "after", from: "2026-11-12" } }])).toEqual(["b", "c"]);
    expect(ids([{ id: "due", value: { kind: "date", op: "after" } }])).toHaveLength(3);
  });

  it("reads every text condition", () => {
    const by = (op: string, query = "") => ids([{ id: "name", value: { kind: "text", op, query } }]);
    expect(by("is", "ada")).toEqual(["a"]);
    expect(by("is not", "ada")).toEqual(["b", "c"]);
    expect(by("contains", "en")).toEqual(["b", "c"]);
    expect(by("does not contain", "en")).toEqual(["a"]);
    expect(by("starts with", "le")).toEqual(["c"]);
    expect(by("ends with", "ji")).toEqual(["b"]);
    expect(by("is empty")).toEqual([]);
    expect(by("is not empty")).toHaveLength(3);
  });

  it("keeps the search apart from a filter on the same column", () => {
    const { result } = renderHook(() =>
      useDataTable({
        data: ROWS,
        columns,
        getRowId: (r) => r.id,
        initialState: {
          columnFilters: [{ id: "name", value: { kind: "text", query: "a" } }],
          globalFilter: { column: "name", query: "en" },
        },
      })
    );
    // "a" in the name (Ada, Lena) and, apart, "en" in it (Kenji, Lena).
    expect(result.current.getRowModel().rows.map((r) => r.id)).toEqual(["c"]);
  });

  it("keeps every row while a filter is empty", () => {
    expect(ids([{ id: "tags", value: { kind: "options", values: [] } }])).toHaveLength(3);
    expect(ids([{ id: "points", value: { kind: "number" } }])).toHaveLength(3);
  });
});

describe("useUndoableRows undoTo", () => {
  it("takes back its own step and what came after, not just the latest", () => {
    const { result } = renderHook(() => useUndoableRows(ROWS, { getId: (r) => r.id }));
    const before = result.current.stepCount;
    act(() => result.current.remove(["a"]));
    act(() => result.current.edit("b", { name: "Kenji M." }));
    act(() => result.current.undoTo(before));
    expect(result.current.rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(result.current.rows[1].name).toBe("Kenji");
    act(() => result.current.redo());
    expect(result.current.rows.map((r) => r.id)).toEqual(["b", "c"]);
  });

  it("still takes back its own step once the history is at its limit", () => {
    const { result } = renderHook(() => useUndoableRows(ROWS, { getId: (r) => r.id, limit: 3 }));
    // Fill the history past its limit: older steps are trimmed away.
    for (const name of ["one", "two", "three", "four"]) act(() => result.current.apply(name, (rows) => [...rows]));
    expect(result.current.stepCount).toBe(4);
    const before = result.current.stepCount;
    act(() => result.current.remove(["a"]));
    expect(result.current.stepCount).toBe(5);
    act(() => result.current.undoTo(before));
    expect(result.current.rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
    // A count from before the trim goes back as far as the history does.
    act(() => result.current.redo());
    act(() => result.current.undoTo(0));
    expect(result.current.rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
});

describe("a filter asked to open", () => {
  const columns: ColumnDef<Row>[] = [{ accessorKey: "name" }, { accessorKey: "tags" }];
  const setup = () => renderHook(() => useDataTable({ data: ROWS, columns, getRowId: (r) => r.id }));

  it("is asked for once: a view that sets the filter again leaves its chip closed", () => {
    const { result } = setup();
    act(() => void result.current.openFilter("tags"));
    expect(result.current.filterRequest?.id).toBe("tags");
    // Another saved view, without the filter, then back to the one with it.
    act(() => result.current.setColumnFilters([]));
    act(() => result.current.setColumnFilters([{ id: "tags", value: { values: ["Web"] } }]));
    expect(result.current.filterRequest).toBeNull();
  });

  it("reports the reader's show or hide, not the row coming back for a filter", () => {
    const seen: boolean[] = [];
    const { result } = renderHook(() =>
      useDataTable({ data: ROWS, columns, getRowId: (r) => r.id, filtersHidden: true, onFiltersHiddenChange: (h) => seen.push(h) })
    );
    expect(result.current.filtersHidden).toBe(true);
    act(() => void result.current.openFilter("tags"));
    expect(result.current.filtersHidden).toBe(false);
    expect(seen).toEqual([]);
    // Set from code: not the reader's choice.
    act(() => result.current.setFiltersHidden(true));
    expect(seen).toEqual([]);
    // The DataTableFilters button.
    act(() => result.current._pressFiltersHidden(false));
    expect(seen).toEqual([false]);
  });
});
