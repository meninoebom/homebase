import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { SectionPreview } from "./SectionPreview";

const renderPreview = (content: string) =>
  render(<SectionPreview horizon="life-goals" content={content} onOpen={() => {}} />);

describe("SectionPreview", () => {
  it("renders each label as a heading above its own list", () => {
    renderPreview("Good at:\n- piano\n- surfing\n\nTeach?\n- music");
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual([
      "Good at:",
      "Teach?",
    ]);
    const [first, second] = screen.getAllByRole("list");
    expect(within(first).getAllByRole("listitem")).toHaveLength(2);
    expect(within(second).getByText("music")).toBeInTheDocument();
  });

  it("says how many items a long list leaves out", () => {
    renderPreview(Array.from({ length: 13 }, (_, i) => `- item ${i}`).join("\n"));
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getByText("3 more")).toBeInTheDocument();
  });

  it("renders a lone opening paragraph as prose, not a heading", () => {
    renderPreview("Live gently.");
    expect(screen.getByText("Live gently.")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("shows which checkboxes are done", () => {
    renderPreview("- [x] soup\n- [ ] walk");
    const [soup, walk] = screen.getAllByRole("listitem");
    expect(within(soup).getByRole("img", { name: "Done" })).toBeInTheDocument();
    expect(within(walk).getByRole("img", { name: "Not done" })).toBeInTheDocument();
  });
});
