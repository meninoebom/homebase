// Zustand store for the Homebase hub.
//
// Owns three things:
//   1. The user's HomebaseConfig (read from disk, written on first run)
//   2. Today's drafts (per-slot writing-field content)
//   3. Save status / last-saved timestamp
//
// `loaded` flips true only after both config and drafts have been read,
// so the morning page never mounts editors against empty initialContent
// and then silently drops the disk content when it arrives.

import { create } from "zustand";
import {
  backupConfig,
  defaultConfig,
  migrateLoadedConfig,
  readConfig,
  writeConfig,
  type HomebaseConfig,
} from "../lib/config";
import { readDaySections, saveDay, todayISO } from "../lib/log";

export type SlotId = string;

export type ConfigError =
  | { kind: "parse-error"; message: string }
  | { kind: "schema-error"; issues: string[] };

// How long the page must sit untouched before a new calendar day is allowed
// to replace it. Someone writing through midnight is still writing
// "today's" entry; the page only rolls over once they have stopped.
const ROLLOVER_IDLE_MS = 5 * 60 * 1000;

interface RitualState {
  // The calendar day the page is pinned to. Set when the day loads and used
  // for every save after that, so a tab left open overnight keeps writing to
  // the day it was opened on instead of copying it into the next day's file.
  date: string | null;
  drafts: Record<SlotId, string>;
  // Each slot's text as this tab last read it from disk or wrote it. The
  // save compares against this to tell "I changed it" from "something else
  // changed it" (see mergeDay).
  base: Record<SlotId, string>;
  // Bumped for a slot when its text is replaced from disk, so the day page
  // remounts that slot's editor (the editors read their text once, at mount).
  revisions: Record<SlotId, number>;
  dirty: boolean;
  lastEditAt: number;
  // Set when a save found the same slot changed here and on disk: the name
  // of the file holding the other version.
  conflictFile: string | null;
  config: HomebaseConfig | null;
  configError: ConfigError | null;
  // True when today's day file failed to READ with a real error (not a
  // missing file, which readDaySections maps to {}). Like configError, the
  // day page renders a recovery screen instead of editors — otherwise the
  // user could write into a blank-looking day and overwrite content that's
  // merely unreadable right now (#83, sibling of #80).
  draftsError: boolean;
  // True when the workspace folder itself can't be reached — a real fs error
  // (revoked permission, folder moved/deleted) on the config read or any
  // config write. Distinct from configError (the file's *contents* are bad,
  // recover by Reset) because the recovery here is to *reconnect the folder*,
  // not rewrite the config. Keeps loadToday from rejecting into day.tsx's
  // `void loadToday()` and hanging the page (#85).
  accessError: boolean;
  loaded: boolean;
  saving: boolean;
  // True when the last autosave write failed. Surfaced inline in the day
  // footer (not the full-page recovery screen — a transient save failure
  // shouldn't yank the user out of their editor). Mirrors the strategy
  // page's saveStatus:"error" → SaveIndicator (#87).
  saveError: boolean;
  // True when the last settings config write (updateConfig) failed. The edit
  // is kept in memory (losing the user's input would be worse) but flagged so
  // the settings page can show it didn't reach disk; cleared on the next
  // successful write (#89).
  configWriteError: boolean;
  lastSavedAt: number | null;

  loadToday: () => Promise<void>;
  setDraft: (slotId: SlotId, body: string) => void;
  /** Write unsaved drafts. Does nothing when nothing changed. */
  saveNow: () => Promise<void>;
  /**
   * Catch up with the outside world: pick up changes made to today's file
   * elsewhere, and move to a new day once the date has changed and the page
   * has been idle. Called when the tab regains focus and on a slow timer.
   */
  sync: () => Promise<void>;
  dismissConflict: () => void;
  resetToDefaults: () => Promise<void>;

  /**
   * Mutate the config in-memory and persist to disk. Used by the
   * settings page for reorder / add / remove / edit. The updater is
   * called with the current config; if it returns the same reference
   * (no change), no write happens.
   */
  updateConfig: (updater: (config: HomebaseConfig) => HomebaseConfig) => Promise<void>;
}

/**
 * True for a "folder unreachable" error (revoked permission), as opposed to a
 * missing file or a content problem. Such an error means the user must
 * reconnect the folder, so it routes to accessError no matter which read/write
 * surfaced it — including a day-file read that fails after the config read
 * already succeeded.
 */
function isAccessError(err: unknown): boolean {
  return (
    err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError")
  );
}

/**
 * Seed a config when the folder has no homebase.config.json.
 *
 * This used to branch: a folder with day files got the author's own legacy
 * slot set, on the theory that its owner was mid-migration from a pre-config
 * build. The starter-practice chooser (#118) took over that job — it writes a
 * config before the app renders — so the only way here now is a config
 * deleted by hand, where the neutral default is right for everybody.
 */
function pickFirstRunConfig(): HomebaseConfig {
  return defaultConfig();
}

// Saves run one at a time. Each save reads the file, merges and writes; two
// overlapping in one tab would each merge against a stale read.
let saveQueue: Promise<void> = Promise.resolve();

export const useRitualStore = create<RitualState>()((set, get) => ({
  date: null,
  drafts: {},
  base: {},
  revisions: {},
  dirty: false,
  lastEditAt: 0,
  conflictFile: null,
  config: null,
  configError: null,
  draftsError: false,
  accessError: false,
  loaded: false,
  saving: false,
  saveError: false,
  configWriteError: false,
  lastSavedAt: null,

  loadToday: async () => {
    // The day page calls this on every mount. Flush first, or re-reading the
    // file would throw away drafts typed just before the user navigated away.
    await get().saveNow();
    const date = todayISO();
    // Still dirty means that save failed. Unsaved text from another day has
    // nowhere to go if the page moves on, so stay on that day; the next sync
    // retries. (Unsaved text from this same day is kept further down.)
    const unsaved = get();
    if (unsaved.dirty && unsaved.saveError && unsaved.date && unsaved.date !== date) return;
    try {
      // Read config first. Three paths:
      //   - missing → seed a default and use it
      //   - parse-error / schema-error → surface as configError; skip drafts
      //     load (the morning page renders the recovery screen instead)
      //   - ok → use it
      let config: HomebaseConfig;
      const result = await readConfig();
      if (result.kind === "missing") {
        config = pickFirstRunConfig();
        await writeConfig(config);
      } else if (result.kind === "parse-error" || result.kind === "schema-error") {
        set({ configError: result, draftsError: false, accessError: false, loaded: true });
        return;
      } else {
        const migration = migrateLoadedConfig(result.config);
        config = migration.config;
        if (migration.migrated) {
          await writeConfig(config);
        }
      }

      // A real day-file read error (not a missing file — readDaySections maps
      // that to {}) must not pass for an empty day. Surface it as draftsError so
      // the page renders a recovery screen instead of editable, overwriteable
      // fields; loaded stays true so the page doesn't hang, and a retry re-reads.
      let sections: Record<SlotId, string>;
      try {
        sections = await readDaySections(date);
      } catch (err) {
        // A revoked-permission / folder-gone error here means the whole folder
        // is unreachable (it just happened to surface on the day read after the
        // config read succeeded) — route it to accessError so the user gets the
        // "reconnect your folder" screen, not "today's writing" (#85 review).
        // Any other read failure (e.g. the day file itself is unreadable) stays
        // draftsError.
        if (isAccessError(err)) {
          console.error("ritual: folder unreachable while reading today's day file", err);
          set({ configError: null, draftsError: false, accessError: true, loaded: true });
          return;
        }
        console.error("ritual: failed to read today's day file", err);
        set({
          config,
          configError: null,
          draftsError: true,
          accessError: false,
          date,
          drafts: {},
          base: {},
          dirty: false,
          loaded: true,
        });
        return;
      }
      const keepDrafts = get().dirty && get().date === date;
      if (keepDrafts) {
        // The flush above failed, so the editors hold text the disk does not.
        // Keep it and only refresh what we know of the disk; the next save
        // merges the two.
        set({
          config,
          configError: null,
          draftsError: false,
          accessError: false,
          base: sections,
          loaded: true,
        });
        return;
      }
      set((state) => ({
        config,
        configError: null,
        draftsError: false,
        accessError: false,
        date,
        drafts: sections,
        base: sections,
        // A new day gets fresh editors; the same day reloaded keeps counting
        // so editors holding older text are replaced.
        revisions: Object.fromEntries(
          Object.keys({ ...state.revisions, ...sections }).map((id) => [
            id,
            (state.revisions[id] ?? 0) + 1,
          ]),
        ),
        dirty: false,
        loaded: true,
      }));
    } catch (err) {
      // A real fs failure on the config read / first-run seed write / migration
      // write path (revoked permission, folder moved or deleted). Without this
      // the rejection escapes into day.tsx's `void loadToday()` and the page
      // hangs unloaded with no recovery. Surface it as accessError instead (#85).
      console.error("ritual: failed to load homebase config", err);
      set({ accessError: true, configError: null, draftsError: false, loaded: true });
    }
  },

  setDraft: (slotId, body) => {
    set((state) => ({
      drafts: { ...state.drafts, [slotId]: body },
      dirty: true,
      lastEditAt: Date.now(),
    }));
  },

  saveNow: async () => {
    if (!get().dirty) return;
    await reconcile(get, set);
  },

  sync: async () => {
    const state = get();
    if (!state.loaded || !state.config || !state.date) return;
    if (state.configError || state.draftsError || state.accessError) return;
    if (state.date !== todayISO() && Date.now() - state.lastEditAt > ROLLOVER_IDLE_MS) {
      await get().loadToday();
      return;
    }
    await reconcile(get, set);
  },

  dismissConflict: () => set({ conflictFile: null }),

  updateConfig: async (updater) => {
    const current = get().config;
    if (!current) return;
    const next = updater(current);
    if (next === current) return;
    set({ config: next }); // optimistic — keep the settings UI responsive
    try {
      await writeConfig(next);
      set({ configWriteError: false });
    } catch (err) {
      // Settings calls this via `await updateConfig(...)` / `void updateConfig(...)`
      // with no catch, so a thrown rejection is unhandled and the change looks
      // saved while disk never changed. Keep the in-memory edit (discarding the
      // user's input would be worse) but flag it so the settings page shows it
      // didn't persist; the next successful edit clears the flag (#89).
      // Surfaced inline (configWriteError → banner) rather than the full-page
      // accessError even for a folder-access failure: on the settings page the
      // user is already where they'd reconnect (the Your folder section).
      console.error("ritual: failed to write config", err);
      set({ configWriteError: true });
    }
  },

  resetToDefaults: async () => {
    // Recovery action — overwrite homebase.config.json with a clean
    // neutral default. Day-file content is left alone. After write,
    // re-run loadToday so the page picks up the new config.
    const fresh = defaultConfig();
    try {
      // Keep what is being replaced. A config that fails to parse is usually
      // one stray comma away from fine, and a working one holds every section
      // the user set up.
      await backupConfig();
      await writeConfig(fresh);
    } catch (err) {
      // The folder became unreachable — don't let the recovery button silently
      // no-op (it's invoked via `void resetToDefaults()`). Surface accessError.
      console.error("ritual: failed to write config on reset", err);
      set({ accessError: true, configError: null, loaded: true });
      return;
    }
    set({ configError: null, configWriteError: false });
    await get().loadToday();
  },
}));

type Get = () => RitualState;
type Set = (partial: Partial<RitualState> | ((state: RitualState) => Partial<RitualState>)) => void;

/**
 * Merge the editor's drafts with today's file and write the result. Queued
 * so only one runs at a time. Never rejects: a failure becomes saveError,
 * and the drafts stay dirty so the next attempt retries.
 */
function reconcile(get: Get, set: Set): Promise<void> {
  const run = async () => {
    const { date, config, drafts, base, loaded, draftsError, accessError, configError } = get();
    // Never write over a day that failed to load or into a folder we can't reach.
    if (!loaded || !config || !date || draftsError || accessError || configError) return;

    const managed = config.slots.map((slot) => slot.id);
    const writing = get().dirty;
    if (writing) set({ saving: true });
    try {
      const result = await saveDay(date, { base, drafts, managed });
      set((state) => {
        const nextDrafts = { ...state.drafts };
        const nextBase = { ...state.base };
        const nextRevisions = { ...state.revisions };
        for (const id of managed) {
          const typedDuringSave = (state.drafts[id] ?? "") !== (drafts[id] ?? "");
          if (result.adopted.includes(id)) {
            // Text typed into this slot while the save was in flight would be
            // lost by adopting the disk copy. Leave base alone instead, so the
            // next save sees both sides changed and keeps a conflict copy.
            if (typedDuringSave) continue;
            nextDrafts[id] = result.sections[id];
            nextRevisions[id] = (state.revisions[id] ?? 0) + 1;
          }
          nextBase[id] = result.sections[id];
        }
        const dirty = managed.some(
          (id) => (nextDrafts[id] ?? "").trim() !== (nextBase[id] ?? "").trim(),
        );
        return {
          drafts: nextDrafts,
          base: nextBase,
          revisions: nextRevisions,
          dirty,
          saving: false,
          saveError: false,
          lastSavedAt: writing ? Date.now() : state.lastSavedAt,
          conflictFile: result.conflictFile ?? state.conflictFile,
        };
      });
    } catch (err) {
      console.error("ritual: save failed", err);
      set({ saving: false, saveError: true });
    }
  };
  saveQueue = saveQueue.then(run, run);
  return saveQueue;
}
