import { describe, expect, it } from "vite-plus/test";
import { buildContext } from "./context";

const NEW_YEARS_DAY = new Date(2027, 0, 1, 9);

describe("buildContext", () => {
  it("includes the five current files and no daily entries", () => {
    const out = buildContext(
      [
        { name: "values.md", text: "Be present." },
        { name: "life-goals.md", text: "Write a book." },
        { name: "year-2027.md", text: "Finish the draft." },
        { name: "month-2027-01.md", text: "Outline it." },
        { name: "week-2026-W53.md", text: "Rest." },
        { name: "2027-01-01.md", text: "A private page." },
      ],
      NEW_YEARS_DAY,
    );
    for (const text of ["Be present.", "Write a book.", "Finish the draft.", "Outline it."]) {
      expect(out).toContain(text);
    }
    expect(out).toContain("## This week (Week 53, 2026)\n\nRest.");
    expect(out).not.toContain("A private page.");
  });

  it("falls back to the last period written, and says so", () => {
    const out = buildContext(
      [
        { name: "year-2025.md", text: "Older." },
        { name: "year-2026.md", text: "Ship it." },
        { name: "year-2027.md", text: "  \n" },
        { name: "year-2028.md", text: "Not yet." },
      ],
      NEW_YEARS_DAY,
    );
    expect(out).toContain("## The last year I wrote about (2026)\n\nShip it.");
    expect(out).not.toContain("Older.");
    expect(out).not.toContain("Not yet.");
  });

  it("ignores conflict copies and is null when nothing is written", () => {
    expect(
      buildContext(
        [
          { name: "values.md", text: "" },
          { name: "year-2026 (copy).md", text: "Stray." },
          { name: "2027-01-01.md", text: "A private page." },
        ],
        NEW_YEARS_DAY,
      ),
    ).toBeNull();
  });
});
