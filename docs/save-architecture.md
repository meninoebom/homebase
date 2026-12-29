# Save architecture

Where writing lives, when it reaches disk, and what a save promises. If the code and this page disagree, the code is right and this page needs fixing.

## Where writing lives

One folder the user picked, read and written through the browser's File System Access API (`homebase/src/lib/fs.ts`). There is no server and no copy anywhere else. The only thing kept in the browser is the remembered folder handle, in IndexedDB.

| File | Holds | Written by |
| ---- | ---- | ---- |
| `YYYY-MM-DD.md` | One day: a `# title`, then one `## <slot id>` section per day-page section | `store/ritual.ts` via `lib/log.ts` |
| `<slot id>/state.md` | A workspace section's standing notes | `components/WorkspaceSlot.tsx` |
| `values.md`, `life-goals.md`, `year-2026.md`, `month-2026-12.md`, `week-2026-W53.md` | One horizon each | `store/strategy.ts` |
| `homebase.config.json` | Sections, prompts, briefing quotes | `lib/config.ts` |
| `conflict-<name>-<timestamp>.md` | The other side of a save conflict | `lib/safe-write.ts` |
| `homebase.config.backup-<timestamp>.json` | The config a reset replaced | `lib/config.ts` |

## The day file format

Only a line that is exactly `## <slot id>` (lowercase letters, digits, hyphens) starts a section. Everything else is body text, including headings the user types. A body line that would be mistaken for a section header is stored with a leading backslash and shown without it. The title line, any text above the first section, and sections for slots that are no longer configured are passed through untouched. Format and merge are pure functions in `lib/day-file.ts`.

## When a save happens

- 800ms after the last keystroke (day page and workspace notes), 500ms on a horizon.
- When the page is left: route change, tab hidden, window closing (`hooks/useKeepInSync.ts`).
- Never without an edit. Opening a page writes nothing.

## What a save promises

1. **It writes to the day or period the page was opened on.** The date and the horizon filename are pinned at load. A tab left open past midnight keeps saving to yesterday; once it has been idle for five minutes it rolls over to the new day or period.
2. **It never assumes the file is unchanged.** Another tab, a text editor, or a sync client on another machine may have written since this tab last read. Every save re-reads first, under a cross-tab lock.
   - Day file: a three-way merge per section. A section changed only elsewhere is taken from disk. A section changed only here is written. A section changed in both places is written from the editor, and the file as it was on disk is copied to a `conflict-…` file.
   - Horizon and workspace files: whole-file. If the disk differs from what this tab last saw, the disk version goes to a `conflict-…` file before the editor's text is written.
3. **A clean page follows the disk.** On focus, and once a minute, pages with no unsaved edits pick up outside changes.
4. **Failures are visible.** A failed read shows a recovery screen instead of an empty editor that could be saved over real text. A failed write shows in the save indicator and is retried on the next edit.

## What it does not promise

- A write that is cut off by the browser being killed can be lost; the window is the debounce above.
- Two machines editing the same file through a sync client can still produce that client's own conflicted copies. Homebase's conflict detection only sees what has reached this machine's disk.
- Backups. The folder is the user's to back up.

## Testing

jsdom has no File System Access API, so unit tests replace the lowest fs layer with an in-memory map and run the real config, log, merge and store code on top (`store/ritual-disk.test.ts`, `store/strategy.test.ts`, `lib/day-file.test.ts`). Any change to the save path should also be driven in a real Chromium browser before merging; the unit tests cannot see handle behavior.
