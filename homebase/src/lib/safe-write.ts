// Two guards every save goes through.
//
// Homebase is not the only thing that can change a file: a second tab, the
// installed app alongside a browser tab, a text editor, or a sync client
// (iCloud, Dropbox) on another machine all write to the same folder. So a
// save never assumes the file is still what this tab last saw.

/**
 * Run `task` while holding the one cross-tab write lock, so a
 * read-compare-write in this tab cannot interleave with one in another tab
 * of the same browser. Browsers without Web Locks just run the task.
 */
export function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return navigator.locks.request("homebase-write", task) as Promise<T>;
}

/**
 * Name for the copy that keeps the other side of a conflict, e.g.
 * `conflict-week-2026-W52-20261228-143205.md`. The `conflict-` prefix keeps
 * it out of every lookup the app does by filename (day files are date-named,
 * horizon files are prefixed by horizon).
 */
export function conflictCopyName(filename: string, now: Date = new Date()): string {
  return `conflict-${stampedName(filename, "", now)}`;
}

/** `name.ext` → `name<infix>-YYYYMMDD-HHMMSS.ext`. */
export function stampedName(filename: string, infix: string, now: Date = new Date()): string {
  const dot = filename.lastIndexOf(".");
  const stem = dot === -1 ? filename : filename.slice(0, dot);
  const ext = dot === -1 ? "" : filename.slice(dot);
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}` +
    `-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `${stem}${infix}-${stamp}${ext}`;
}

export interface TextFile {
  /** Current text, or null when the file does not exist. */
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
  /** Write a sibling file next to this one. */
  writeSibling(name: string, text: string): Promise<void>;
  /** The file's own name, used to name a conflict copy. */
  name: string;
}

/**
 * Write `next` to a whole-file document, unless the file changed since this
 * tab last saw it (`base`). In that case the version on disk is first copied
 * to a conflict file, then `next` is written. Returns the conflict copy's
 * name, or null when there was no conflict.
 */
export function guardedWrite(file: TextFile, base: string, next: string): Promise<string | null> {
  return withWriteLock(async () => {
    const disk = (await file.read()) ?? "";
    let conflictFile: string | null = null;
    if (disk !== base && disk !== next && disk.trim().length > 0) {
      conflictFile = conflictCopyName(file.name);
      await file.writeSibling(conflictFile, disk);
    }
    if (disk !== next) await file.write(next);
    return conflictFile;
  });
}
