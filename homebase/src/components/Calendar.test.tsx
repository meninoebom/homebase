import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { Calendar } from "./Calendar";
import { buildJournal } from "../lib/journal";

const file = (name: string, text: string) => ({ name, text, lastModified: 0 });
const JOURNAL = buildJournal(
  [
    file("2026-11-30.md", "## today\n\nStarted the letters."),
    file("2026-12-14.md", "## today\n\nCancelled two meetings.\n\nLoose second paragraph."),
    file("2026-12-27.md", "## today\n\nWalked to the reservoir."),
    file("week-2026-W51.md", "Fewer meetings."),
    file("month-2026-12.md", "Close the year gently."),
  ],
  [],
);

function show(props: Partial<Parameters<typeof Calendar>[0]> = {}) {
  const handlers = { onMonth: vi.fn(), onOpen: vi.fn(), onHome: vi.fn(), onWrite: vi.fn() };
  render(
    <Calendar
      journal={JOURNAL}
      now={new Date(2026, 11, 28, 9)}
      month="2026-12"
      open={null}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

const reader = () => within(screen.getByRole("article"));

describe("Calendar", () => {
  it("starts on the last day you wrote", () => {
    show();
    expect(reader().getByText("Walked to the reservoir.")).toBeVisible();
  });

  it("shows all of an open day, not only its first line", () => {
    show({ open: "2026-12-14" });
    expect(reader().getByText("Loose second paragraph.")).toBeVisible();
  });

  it("opens days, and the week and month they belong to", () => {
    const { onOpen } = show();
    fireEvent.click(screen.getByRole("button", { name: "Monday, December 14" }));
    fireEvent.click(screen.getByRole("button", { name: "Fewer meetings." }));
    fireEvent.click(screen.getByRole("button", { name: "Close the year gently." }));
    expect(onOpen.mock.calls.map(([page]) => page.key)).toEqual([
      "2026-12-14",
      "2026-W51",
      "2026-12",
    ]);
  });

  it("steps to the earlier written day across months", () => {
    const { onOpen } = show({ open: "2026-12-14" });
    fireEvent.click(reader().getByRole("button", { name: "Earlier" }));
    expect(onOpen.mock.calls[0][0].key).toBe("2026-11-30");
  });

  it("stops at the first month with writing and at this month", () => {
    show();
    expect(screen.getByRole("button", { name: "January" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "November" })).toBeEnabled();
  });

  it("goes to today's page when today is still blank", () => {
    const { onWrite } = show();
    fireEvent.click(screen.getByRole("button", { name: /^Today/ }));
    expect(onWrite).toHaveBeenCalledOnce();
  });

  it("searches every month", () => {
    const { onOpen } = show();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "letters" } });
    expect(screen.getByRole("status")).toHaveTextContent("1 page");
    fireEvent.click(screen.getByRole("button", { name: /November 30/ }));
    expect(onOpen.mock.calls[0][0].key).toBe("2026-11-30");
  });
});
