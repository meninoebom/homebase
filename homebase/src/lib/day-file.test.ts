import { describe, expect, it } from "vite-plus/test";
import { mergeDay, parseDay, serializeDay } from "./day-file";

const roundTrip = (text: string) => serializeDay(parseDay(text));

describe("day file format", () => {
  it("keeps the user's own headings inside a section", () => {
    const text = "# Monday, December 28, 2026\n\n## today\n\n# Big idea\n\n## Sub Point\n\nbody\n";
    const day = parseDay(text);
    expect(day.sections).toEqual([{ id: "today", body: "# Big idea\n\n## Sub Point\n\nbody" }]);
    expect(roundTrip(text)).toBe(text);
  });

  it("round-trips a body line that looks exactly like a section header", () => {
    const day = { title: "# T", preamble: "", sections: [{ id: "today", body: "a\n## todo\nb" }] };
    const text = serializeDay(day);
    expect(text).toContain("\\## todo");
    expect(parseDay(text).sections).toEqual(day.sections);
  });

  it("round-trips a body line the user really did start with a backslash", () => {
    const day = { title: "# T", preamble: "", sections: [{ id: "today", body: "\\## todo" }] };
    expect(parseDay(serializeDay(day)).sections).toEqual(day.sections);
  });

  it("keeps text above the first section and a hand-written title", () => {
    const text = "# My own title\n\nloose notes\n\n## today\n\nbody\n";
    expect(parseDay(text)).toMatchObject({ title: "# My own title", preamble: "loose notes" });
    expect(roundTrip(text)).toBe(text);
  });

  it("reads files written by the old format unchanged", () => {
    const text = "# Friday, May 8, 2026\n\n## dreams\n\nflying\n\n## inner-weather\n\ncalm\n";
    expect(parseDay(text).sections).toEqual([
      { id: "dreams", body: "flying" },
      { id: "inner-weather", body: "calm" },
    ]);
    expect(roundTrip(text)).toBe(text);
  });
});

describe("files touched by other editors", () => {
  it("parses a file saved with Windows line endings", () => {
    const day = parseDay("# T\r\n\r\n## today\r\n\r\nbody\r\n");
    expect(day.sections).toEqual([{ id: "today", body: "body" }]);
  });
});

describe("mergeDay", () => {
  const merge = (
    disk: string,
    base: Record<string, string>,
    mine: Record<string, string>,
    managed = ["a", "b"],
  ) => mergeDay({ disk: parseDay(disk), base, mine, managed, defaultTitle: "Title" });

  it("writes my change when the disk is as I last saw it", () => {
    const r = merge("## a\n\nold\n", { a: "old" }, { a: "new" });
    expect(r.sections.a).toBe("new");
    expect(r).toMatchObject({ changed: true, adopted: [], conflicts: [] });
  });

  it("removes a section when its text is cleared", () => {
    const r = merge("## a\n\nold\n\n## b\n\nkeep\n", { a: "old", b: "keep" }, { a: "", b: "keep" });
    expect(serializeDay(r.day)).toBe("# Title\n\n## b\n\nkeep\n");
  });

  it("adopts a slot changed only on disk, without counting as a change to write", () => {
    const r = merge("## a\n\ntheirs\n", { a: "old" }, { a: "old" });
    expect(r.sections.a).toBe("theirs");
    expect(r).toMatchObject({ changed: false, adopted: ["a"], conflicts: [] });
  });

  it("merges edits to different slots from two writers", () => {
    const r = merge("## a\n\nold\n\n## b\n\ntheirs\n", { a: "old", b: "" }, { a: "mine", b: "" });
    expect(r.sections).toEqual({ a: "mine", b: "theirs" });
    expect(r.conflicts).toEqual([]);
  });

  it("reports a conflict when the same slot changed on both sides, and keeps mine", () => {
    const r = merge("## a\n\ntheirs\n", { a: "old" }, { a: "mine" });
    expect(r.sections.a).toBe("mine");
    expect(r.conflicts).toEqual(["a"]);
  });

  it("passes through sections the page does not own, in place", () => {
    const r = merge("## retired\n\nstill here\n\n## a\n\nold\n", { a: "old" }, { a: "new" });
    expect(serializeDay(r.day)).toBe("# Title\n\n## retired\n\nstill here\n\n## a\n\nnew\n");
  });
});
