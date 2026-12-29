// Day files and workspace state: reading, and the guarded saves.
//
// Files live under the FileSystemDirectoryHandle the user picked once on
// first run (see fs.ts). Layout inside that directory is identical to the
// Tauri version:
//   <log-dir>/YYYY-MM-DD.md         — day logs
//   <log-dir>/<slot>/state.md       — workspace slot state
//
// Preserves §15 rule 4 (grep is the memory layer): the files are real
// plaintext on disk, greppable from Terminal, and survive the app.

import { readFile, readNested, writeFile, writeNested } from "./fs";

import { mergeDay, parseDay, serializeDay } from "./day-file";
import { conflictCopyName, guardedWrite, withWriteLock, type TextFile } from "./safe-write";

export async function readDay(date: string): Promise<string> {
  validateDate(date);
  return readFile(`${date}.md`);
}

export async function readState(slot: string): Promise<string> {
  validateSlot(slot);
  return readNested([slot, "state.md"]);
}

/**
 * Save a workspace slot's standing notes. `base` is the text this tab last
 * read or wrote; if the file changed underneath, the other version is kept
 * in a conflict copy whose name is returned.
 */
export async function writeState(slot: string, base: string, text: string): Promise<string | null> {
  validateSlot(slot);
  const file: TextFile = {
    name: "state.md",
    read: () => readNested([slot, "state.md"]),
    write: (next) => writeNested([slot, "state.md"], next),
    writeSibling: (name, copy) => writeNested([slot, name], copy),
  };
  return guardedWrite(file, base, text);
}

export interface SaveDayInput {
  /** Each slot's text as this tab last read or wrote it. */
  base: Record<string, string>;
  /** Each slot's text in the editor now. An empty string removes the section. */
  drafts: Record<string, string>;
  /** The slot ids the day page owns, in display order. */
  managed: string[];
}

export interface SaveDayResult {
  /** What each managed slot holds on disk after this save. */
  sections: Record<string, string>;
  /** Slots whose newer text was picked up from disk. */
  adopted: string[];
  /** Name of the file holding the other side of a conflict, or null. */
  conflictFile: string | null;
}

/**
 * Bring the day file and the editor into agreement. Reads the file as it is
 * now and merges slot by slot (see mergeDay), so a save from a stale tab
 * never erases what another tab, app or device wrote. Sections the page does
 * not own, the title line and any text above the first section pass through
 * untouched. Writes nothing unless the editor's text differs from the file.
 */
export function saveDay(date: string, input: SaveDayInput): Promise<SaveDayResult> {
  validateDate(date);
  input.managed.forEach(validateSlot);
  const filename = `${date}.md`;

  return withWriteLock(async () => {
    const raw = await readFile(filename);
    const merged = mergeDay({
      disk: parseDay(raw),
      base: input.base,
      mine: input.drafts,
      managed: input.managed,
      defaultTitle: humanDate(date),
    });

    let conflictFile: string | null = null;
    if (merged.conflicts.length > 0) {
      conflictFile = conflictCopyName(filename);
      await writeFile(conflictFile, raw);
    }

    // Only write when the editor actually changes the file. A sync that merely
    // picks up outside changes must leave the file byte-for-byte alone.
    if (merged.changed) await writeFile(filename, serializeDay(merged.day));

    return { sections: merged.sections, adopted: merged.adopted, conflictFile };
  });
}

export async function readDaySections(date: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const section of parseDay(await readDay(date)).sections) {
    out[section.id] = section.body;
  }
  return out;
}

export function todayISO(): string {
  return localDateISO(new Date());
}

export function localDateISO(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// -- helpers ------------------------------------------------------------

function validateDate(date: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`bad date: ${date}`);
  }
}

function validateSlot(slot: string): void {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slot)) {
    throw new Error(`bad slot name: ${slot}`);
  }
}

function humanDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const date = new Date(y, m - 1, d);
  return `${weekdays[date.getDay()]}, ${months[m - 1]} ${d}, ${y}`;
}
