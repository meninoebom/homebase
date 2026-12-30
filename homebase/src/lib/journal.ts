// Everything written so far, arranged for looking back: one page per day, week
// and month that has words in it. Built fresh from the folder each time the
// calendar opens and never written to, so it stays clear of both stores, which
// are pinned to the current day and period.

import { addDays, addMonths, parseISO, startOfISOWeek } from "date-fns";
import type { SlotConfig } from "./config";
import { parseDay } from "./day-file";
import { hourOf } from "./daylight";
import type { FileSnapshot } from "./fs";
import { localDateISO } from "./log";
import { extractCollapsedPreview, readingLines } from "./markdown-preview";
import { PeriodKey } from "./period-key";

export type PageKind = "day" | "week" | "month";

export interface JournalPage {
  /** `2026-12-27`, `2026-W52` or `2026-12`. */
  key: string;
  kind: PageKind;
  /** First calendar day of the page. */
  starts: string;
  sections: { title: string | null; body: string }[];
  /** Hour of day it was last written, or null when that can't be known. */
  hour: number | null;
}

export type Journal = ReadonlyMap<string, JournalPage>;

const FILE_RE = /^(?:(\d{4}-\d{2}-\d{2})|week-(\d{4}-W\d{2})|month-(\d{4}-\d{2}))\.md$/;
const SMALL_HOURS = 4;

export function isJournalFile(name: string): boolean {
  return FILE_RE.test(name);
}

export function kindOf(key: string): PageKind | null {
  const kind = /^\d{4}-\d{2}-\d{2}$/.test(key)
    ? "day"
    : /^\d{4}-W\d{2}$/.test(key)
      ? "week"
      : /^\d{4}-\d{2}$/.test(key)
        ? "month"
        : null;
  return kind && !Number.isNaN(parseISO(key).getTime()) ? kind : null;
}

/**
 * The file's modified time stands in for when a day was written, but only when
 * it falls on that day or in the small hours after it. A folder that was synced,
 * cloned or copied carries the date of the copy, and that would be a wrong color
 * rather than a missing one.
 */
export function hourWritten(day: string, lastModified: number): number | null {
  const written = new Date(lastModified);
  if (localDateISO(written) === day) return hourOf(written);
  const nextDay = localDateISO(addDays(parseISO(day), 1));
  return localDateISO(written) === nextDay && written.getHours() < SMALL_HOURS
    ? hourOf(written)
    : null;
}

function titleFromId(id: string): string {
  const words = id.replace(/-/g, " ");
  return words[0].toUpperCase() + words.slice(1);
}

export function buildJournal(files: FileSnapshot[], slots: SlotConfig[]): Journal {
  const journal = new Map<string, JournalPage>();
  for (const { name, text, lastModified } of files) {
    const match = FILE_RE.exec(name);
    const key = match?.[1] ?? match?.[2] ?? match?.[3];
    const kind = key && kindOf(key);
    if (!key || !kind) continue;

    let sections: JournalPage["sections"] = [{ title: null, body: text.trim() }];
    if (kind === "day") {
      const day = parseDay(text);
      sections = [
        { title: null, body: day.preamble },
        ...day.sections.map(({ id, body }) => {
          const slot = slots.find((s) => s.id === id);
          return { title: slot ? slot.title || null : titleFromId(id), body };
        }),
      ];
    }
    sections = sections.filter((section) => section.body !== "");
    if (sections.length === 0) continue;

    const starts = localDateISO(parseISO(key));
    const hour = kind === "day" ? hourWritten(key, lastModified) : null;
    journal.set(key, { key, kind, starts, sections, hour });
  }
  return journal;
}

/** One kind of page, oldest first. */
export function pagesOf(journal: Journal, kind: PageKind): JournalPage[] {
  return [...journal.values()]
    .filter((page) => page.kind === kind)
    .sort((a, b) => a.starts.localeCompare(b.starts));
}

export function firstLine(page: JournalPage): string {
  const [{ body }] = page.sections;
  return extractCollapsedPreview(body) ?? readingLines(body)[0].text;
}

export interface WeekRow {
  key: string;
  /** Monday first. Null where the day belongs to another month. */
  days: (string | null)[];
}

export function monthRows(month: string): WeekRow[] {
  const rows: WeekRow[] = [];
  const first = parseISO(month);
  for (let monday = startOfISOWeek(first); ; monday = addDays(monday, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => localDateISO(addDays(monday, i)));
    const inMonth = days.map((day) => (day.startsWith(`${month}-`) ? day : null));
    if (inMonth.every((day) => day === null)) return rows;
    rows.push({ key: PeriodKey.current("week", monday)!, days: inMonth });
  }
}

export function shiftMonth(month: string, by: number): string {
  return localDateISO(addMonths(parseISO(month), by)).slice(0, 7);
}

export interface Hit {
  page: JournalPage;
  before: string;
  match: string;
  after: string;
}

const CONTEXT = 60;

/** Pages containing `query`, newest first, each with the words around it. */
export function searchJournal(journal: Journal, query: string): Hit[] {
  const wanted = query.trim().toLowerCase();
  if (wanted === "") return [];
  const hits: Hit[] = [];
  for (const page of journal.values()) {
    const lines = page.sections.flatMap(({ title, body }) => [
      ...readingLines(body).map((line) => line.text),
      title ?? "",
    ]);
    const line = lines.find((text) => text.toLowerCase().includes(wanted));
    if (line === undefined) continue;
    const at = line.toLowerCase().indexOf(wanted);
    const end = at + wanted.length;
    const before = line.slice(Math.max(0, at - CONTEXT), at);
    const after = line.slice(end, end + CONTEXT);
    hits.push({
      page,
      before: at > CONTEXT ? `…${before}` : before,
      match: line.slice(at, end),
      after: line.length > end + CONTEXT ? `${after}…` : after,
    });
  }
  return hits.sort((a, b) => b.page.starts.localeCompare(a.page.starts));
}
