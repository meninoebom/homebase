import { describe, expect, it } from "vite-plus/test";
import { extractCollapsedPreview, extractSections, readingLines } from "./markdown-preview";

const section = (patch: object) => ({
  heading: null,
  intro: null,
  items: [],
  ordered: false,
  ...patch,
});

const bullets = (...texts: string[]) => texts.map((text) => ({ text, done: null }));

describe("readingLines", () => {
  it("keeps every line, without the markdown marks", () => {
    const lines = readingLines(
      "# Craft\n\n- [x] **Sand** it\n  - twice\n2. Oil\nLoose words\nand more",
    );
    expect(
      lines.map((line) => [line.kind, line.marker, line.text, line.done, line.indent]),
    ).toEqual([
      ["heading", "", "Craft", null, 0],
      ["gap", "", "", null, 0],
      ["item", "•", "Sand it", true, 0],
      ["item", "•", "twice", null, 1],
      ["item", "2.", "Oil", null, 0],
      ["text", "", "Loose words", null, 0],
      ["text", "", "and more", null, 0],
    ]);
  });
});

describe("extractSections", () => {
  it("returns nothing for empty, heading-only, or rule-only content", () => {
    expect(extractSections("")).toEqual([]);
    expect(extractSections("   \n\n   ")).toEqual([]);
    expect(extractSections("# Title\n## Subhead")).toEqual([]);
    expect(extractSections("---\n\n* * *")).toEqual([]);
  });

  it("keeps each list under the plain line that introduces it", () => {
    const md =
      "What do I want to be good at:\n- piano\n- surfing\n\nWhat do I want to teach?\n- music\n\nKnown for?\n\n- kindness";
    expect(extractSections(md)).toEqual([
      section({ intro: "What do I want to be good at:", items: bullets("piano", "surfing") }),
      section({ intro: "What do I want to teach?", items: bullets("music") }),
      section({ intro: "Known for?", items: bullets("kindness") }),
    ]);
  });

  it("starts a new section when a label follows a bullet without a blank line", () => {
    expect(extractSections("First\n- a\nSecond\n- b").map((s) => s.intro)).toEqual([
      "First",
      "Second",
    ]);
  });

  it("keeps a heading and the prose beneath it", () => {
    expect(extractSections("## Health\nMove daily.\n- run\n\n## Work\n- write")).toEqual([
      section({ heading: "Health", intro: "Move daily.", items: bullets("run") }),
      section({ heading: "Work", items: bullets("write") }),
    ]);
  });

  it("joins wrapped lines into one paragraph and leaves later loose prose out", () => {
    expect(extractSections("First line.\nSecond line.\n\nMore prose.\n\nEven more.")).toEqual([
      section({ intro: "First line. Second line." }),
    ]);
  });

  it("handles bullets with no label", () => {
    expect(extractSections("* one\n* two")).toEqual([section({ items: bullets("one", "two") })]);
  });

  it("marks numbered lists as ordered", () => {
    expect(extractSections("1. one\n2. two")).toEqual([
      section({ items: bullets("one", "two"), ordered: true }),
    ]);
  });

  it("reads checkboxes as done or not, and skips nested and empty bullets", () => {
    const md = "- [ ] Pending\n  - nested\n  wrapped text\n- \n-\n- [x] Done\n- [ ] ";
    expect(extractSections(md)).toEqual([
      section({
        items: [
          { text: "Pending", done: false },
          { text: "Done", done: true },
        ],
      }),
    ]);
  });

  it("returns every item in a long list", () => {
    const md = Array.from({ length: 20 }, (_, i) => `- item ${i}`).join("\n");
    expect(extractSections(md)[0].items).toHaveLength(20);
  });
});

describe("extractCollapsedPreview", () => {
  it("prefers the opening paragraph, then the first bullet", () => {
    expect(extractCollapsedPreview("# Title\n\nLead.\n- a")).toBe("Lead.");
    expect(extractCollapsedPreview("- a\n- b")).toBe("a");
    expect(extractCollapsedPreview("# Title")).toBeNull();
  });
});

describe("inline markdown in previews", () => {
  it("shows the words without their markup", () => {
    expect(extractCollapsedPreview("**Pay attention.** Read [this](https://x.test) `now`")).toBe(
      "Pay attention. Read this now",
    );
  });

  it("leaves underscores and asterisks inside words alone", () => {
    expect(extractCollapsedPreview("rename my_file_name, then 2 * 3 * 4")).toBe(
      "rename my_file_name, then 2 * 3 * 4",
    );
  });
});
