import { describe, expect, it } from "vite-plus/test";
import {
  buildJournal,
  firstLine,
  hourWritten,
  isJournalFile,
  kindOf,
  monthRows,
  searchJournal,
  shiftMonth,
} from "./journal";

const at = (...args: [number, number, number, number, number]) => new Date(...args).getTime();
const file = (name: string, text: string, lastModified = 0) => ({ name, text, lastModified });

describe("hourWritten", () => {
  it("trusts a file last changed on its own day", () => {
    expect(hourWritten("2026-12-27", at(2026, 11, 27, 21, 30))).toBe(21.5);
  });

  it("counts the small hours as the night before", () => {
    expect(hourWritten("2026-12-31", at(2027, 0, 1, 1, 0))).toBe(1);
    expect(hourWritten("2026-12-31", at(2027, 0, 1, 8, 0))).toBeNull();
  });

  it("does not trust a file copied or synced later", () => {
    expect(hourWritten("2026-06-01", at(2026, 11, 27, 21, 30))).toBeNull();
  });
});

describe("buildJournal", () => {
  it("reads days, weeks and months and leaves out empty files", () => {
    const journal = buildJournal(
      [
        file("2026-12-27.md", "# Sunday\n\n## inner-weather\n\nClear.\n\n## dreams\n\nA house.\n"),
        file("2026-12-26.md", "# Saturday\n"),
        file("week-2026-W52.md", "Rest."),
        file("month-2026-12.md", "Close gently."),
      ],
      [{ id: "dreams", kind: "prompt", title: "Dreams, if any", prompt: "?" }],
    );
    expect([...journal.keys()]).toEqual(["2026-12-27", "2026-W52", "2026-12"]);
    expect(journal.get("2026-12-27")?.sections).toEqual([
      { title: "Inner weather", body: "Clear." },
      { title: "Dreams, if any", body: "A house." },
    ]);
    expect(journal.get("2026-W52")?.starts).toBe("2026-12-21");
    expect(firstLine(journal.get("2026-12")!)).toBe("Close gently.");
  });

  it("ignores other files in the folder", () => {
    expect(isJournalFile("values.md")).toBe(false);
    expect(isJournalFile("conflict-2026-12-27-1.md")).toBe(false);
    expect(kindOf("2026-13")).toBeNull();
    expect(kindOf("2026-02-31")).toBeNull();
  });
});

describe("monthRows", () => {
  it("names each row by its ISO week, across the turn of the year", () => {
    expect(monthRows("2026-12").map((row) => row.key)).toEqual([
      "2026-W49",
      "2026-W50",
      "2026-W51",
      "2026-W52",
      "2026-W53",
    ]);
    expect(monthRows("2025-12").slice(-1)[0].key).toBe("2026-W01");
  });

  it("holds every day of the month once, Monday first", () => {
    const rows = monthRows("2026-12");
    expect(rows[0].days).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(rows.flatMap((row) => row.days).filter(Boolean)).toHaveLength(31);
  });

  it("steps over a year", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});

describe("searchJournal", () => {
  it("finds words in any case, newest first, with the words around them", () => {
    const journal = buildJournal(
      [file("2025-03-01.md", "## today\n\nThe Lake froze."), file("2026-03-01.md", "The lake.")],
      [],
    );
    expect(searchJournal(journal, " LAKE ").map((hit) => [hit.page.key, hit.match])).toEqual([
      ["2026-03-01", "lake"],
      ["2025-03-01", "Lake"],
    ]);
    expect(searchJournal(journal, "  ")).toEqual([]);
  });
});
