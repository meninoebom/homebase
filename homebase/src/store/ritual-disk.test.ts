// The day page's store against an in-memory folder: the real config, log and
// day-file code run, and only the lowest fs layer is replaced. Each test is a
// way a user could have lost writing.

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const files = new Map<string, string>();
let failWrites = false;
const writes: string[] = [];

vi.mock("../lib/fs", () => ({
  readFile: async (name: string) => files.get(name) ?? "",
  readNested: async (segments: string[]) => files.get(segments.join("/")) ?? "",
  writeFile: async (name: string, text: string) => {
    if (failWrites) throw new DOMException("denied", "NotAllowedError");
    writes.push(name);
    files.set(name, text);
  },
  writeNested: async (segments: string[], text: string) => {
    files.set(segments.join("/"), text);
  },
  listTopLevelFiles: async () => [...files.keys()],
}));

const { useRitualStore } = await import("./ritual");
const { serializeConfig } = await import("../lib/config");

const CONFIG = serializeConfig({
  version: 1,
  slots: [
    { id: "dreams", kind: "prompt", prompt: "?" },
    { id: "today", kind: "prompt", prompt: "?" },
  ],
  briefing: { enabled: false, quotes: ["kept so the quote backfill does not rewrite the config"] },
});

const store = () => useRitualStore.getState();
const dayWrites = () => writes.filter((name) => /^\d{4}-\d{2}-\d{2}\.md$/.test(name));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 9, 0));
  files.clear();
  files.set("homebase.config.json", CONFIG);
  writes.length = 0;
  failWrites = false;
  useRitualStore.setState({ loaded: false, config: null, date: null, drafts: {}, base: {} });
  useRitualStore.setState({ dirty: false, conflictFile: null, saveError: false, lastEditAt: 0 });
});

afterEach(() => vi.useRealTimers());

describe("the day page never loses writing", () => {
  it("keeps headings the user typed inside a section", async () => {
    await store().loadToday();
    store().setDraft("today", "# Plan\n\n## Later\n\nrest");
    await store().saveNow();

    await store().loadToday();
    expect(store().drafts.today).toBe("# Plan\n\n## Later\n\nrest");
    store().setDraft("dreams", "x");
    await store().saveNow();
    expect(files.get("2026-12-28.md")).toContain("# Plan\n\n## Later\n\nrest");
  });

  it("does not write anything just because the page was opened", async () => {
    files.set("2026-12-28.md", "# Mine\n\n## today\n\n# Heading\n\nbody\n");
    await store().loadToday();
    await store().saveNow();
    await store().sync();
    expect(dayWrites()).toEqual([]);
  });

  it("persists clearing a section", async () => {
    await store().loadToday();
    store().setDraft("today", "regret this");
    await store().saveNow();
    store().setDraft("today", "");
    await store().saveNow();
    expect(files.get("2026-12-28.md")).not.toContain("regret this");

    await store().loadToday();
    expect(store().drafts.today ?? "").toBe("");
  });

  it("keeps writing to the day the page was opened on after midnight", async () => {
    await store().loadToday();
    store().setDraft("today", "late night thought");
    vi.setSystemTime(new Date(2026, 11, 29, 0, 10));
    await store().saveNow();

    expect(files.get("2026-12-28.md")).toContain("late night thought");
    expect(files.has("2026-12-29.md")).toBe(false);
  });

  it("rolls over to a blank new day once the page has been idle", async () => {
    await store().loadToday();
    vi.setSystemTime(new Date(2026, 11, 28, 23, 58));
    store().setDraft("today", "monday");
    vi.setSystemTime(new Date(2026, 11, 29, 0, 1));
    await store().sync();
    expect(store().date).toBe("2026-12-28");

    vi.setSystemTime(new Date(2026, 11, 29, 7, 0));
    await store().sync();
    expect(store().date).toBe("2026-12-29");
    expect(store().drafts.today ?? "").toBe("");
    expect(files.get("2026-12-28.md")).toContain("monday");
  });

  it("does not drop words typed just before leaving and returning to the page", async () => {
    await store().loadToday();
    store().setDraft("today", "typed then navigated away");
    await store().loadToday();
    expect(store().drafts.today).toBe("typed then navigated away");
  });

  it("picks up a change made elsewhere when this tab has not touched that section", async () => {
    await store().loadToday();
    files.set("2026-12-28.md", "# T\n\n## dreams\n\nwritten in another tab\n");
    store().setDraft("today", "mine");
    await store().saveNow();

    expect(store().drafts.dreams).toBe("written in another tab");
    expect(files.get("2026-12-28.md")).toContain("written in another tab");
    expect(files.get("2026-12-28.md")).toContain("mine");
    expect(store().conflictFile).toBeNull();
  });

  it("keeps both versions when the same section changed here and elsewhere", async () => {
    files.set("2026-12-28.md", "# T\n\n## today\n\noriginal\n");
    await store().loadToday();
    files.set("2026-12-28.md", "# T\n\n## today\n\nedited in a text editor\n");
    store().setDraft("today", "edited here");
    await store().saveNow();

    expect(files.get("2026-12-28.md")).toContain("edited here");
    const copy = store().conflictFile;
    expect(copy).toMatch(/^conflict-2026-12-28-\d{8}-\d{6}\.md$/);
    expect(files.get(copy ?? "")).toContain("edited in a text editor");
  });

  it("keeps unsaved text when a save fails and the page is opened again", async () => {
    await store().loadToday();
    store().setDraft("today", "could not be written yet");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    failWrites = true;
    await store().loadToday();
    expect(store().drafts.today).toBe("could not be written yet");

    vi.setSystemTime(new Date(2026, 11, 29, 9, 0));
    await store().sync();
    expect(store().date).toBe("2026-12-28");
    expect(store().drafts.today).toBe("could not be written yet");

    failWrites = false;
    await store().sync();
    spy.mockRestore();
    expect(files.get("2026-12-28.md")).toContain("could not be written yet");
  });

  it("surfaces a failed write and saves on the next attempt", async () => {
    await store().loadToday();
    store().setDraft("today", "words");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    failWrites = true;
    await expect(store().saveNow()).resolves.toBeUndefined();
    expect(store()).toMatchObject({ saveError: true, saving: false, dirty: true });

    failWrites = false;
    await store().saveNow();
    spy.mockRestore();
    expect(store()).toMatchObject({ saveError: false, dirty: false });
    expect(files.get("2026-12-28.md")).toContain("words");
  });
});

describe("resetting the config", () => {
  it("keeps a copy of the config it replaces", async () => {
    files.set("homebase.config.json", '{ "version": 1, "slots": [ oops');
    await store().loadToday();
    expect(store().configError).not.toBeNull();

    await store().resetToDefaults();
    const backup = [...files.keys()].find((name) => name.startsWith("homebase.config.backup-"));
    expect(files.get(backup ?? "")).toBe('{ "version": 1, "slots": [ oops');
    expect(store().configError).toBeNull();
  });
});
