// @vitest-environment jsdom
/**
 * The queue often sits in the composer's <form>: its own buttons act on the
 * queue and never submit it.
 */
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { QueuedStack } from "@/registry/blocks/queued-stack";

beforeAll(() => {
  // jsdom has neither; the icon size step and the drag list ask for them.
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

afterEach(cleanup);

it("Edit and Remove act on the message without submitting a form around them", () => {
  const onEdit = vi.fn();
  const onRemove = vi.fn();
  const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
  const { getByRole, container } = render(
    <form onSubmit={onSubmit}>
      <QueuedStack queue={[{ id: "a", text: "Hello", files: [] }]} onQueueChange={() => {}} onEdit={onEdit} onRemove={onRemove} bottom={0} />
    </form>,
  );
  for (const name of [/^Edit/, /^Remove/]) fireEvent.click(getByRole("button", { name, hidden: true }));
  expect(onEdit).toHaveBeenCalledTimes(1);
  expect(onRemove).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
  for (const button of container.querySelectorAll("button")) expect(button.type).toBe("button");
});
