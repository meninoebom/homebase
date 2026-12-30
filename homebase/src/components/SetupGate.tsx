// First-run gate. Blocks the whole app until the user has picked the
// folder Homebase keeps its files in. Once picked, the choice is
// remembered (IndexedDB) — the user shouldn't see this screen again
// unless the browser drops the permission (e.g. site data cleared).
//
// The File System Access API requires a user gesture to prompt, so the
// gate renders an explicit "Choose folder" button rather than auto-firing
// the picker.

import { useEffect, useState } from "react";
import {
  configFromPreset,
  DEFAULT_PRESET_ID,
  layoutPresets,
  readConfig,
  writeConfig,
  type LayoutPreset,
} from "../lib/config";
import {
  folderIsReachable,
  fsaSupported,
  getSavedHomebaseFolder,
  hasSavedHomebaseFolder,
  pickHomebaseFolder,
  requestHomebaseFolderPermission,
  savedHomebaseFolderName,
} from "../lib/fs";
import { useNow } from "../hooks/useNow";
import { css, daylightAt, hourOf, textOn } from "../lib/daylight";
import { LAYERS, type LayerId } from "../lib/strata";
import { Doorway } from "./Room";
import { LAYER_TITLE } from "./Strata";

// The static marketing page in public/welcome/. It is the only surface a
// stranger can read before granting filesystem access, so every dead end in
// this gate links to it. Built from BASE_URL so it survives a base-path change.
const WELCOME_URL = `${import.meta.env.BASE_URL}welcome/`;
const APP_URL = "https://homebase.you/";

/**
 * Rough mobile check, used only to pick which "wrong browser" copy to show.
 * Worth splitting because the two audiences need opposite advice: a desktop
 * Safari user should switch browsers, while a Chrome-on-Android user is
 * already in Chromium and would be baffled by "use a Chromium browser" —
 * their problem is the device, since the directory picker ships on no mobile
 * browser at all.
 */
function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

type GateState =
  | { kind: "checking" }
  | { kind: "unsupported" }
  // first-time setup: no handle saved yet
  | { kind: "first-run" }
  // folder picked on a fresh install (no existing config): let the user
  // pick a starter practice before they land in the app
  | { kind: "choose-practice" }
  // handle saved but browser dropped the grant; one click silently
  // reconnects in the common case
  | { kind: "reconnect" }
  // handle saved and permitted, but the folder is no longer where it was
  | { kind: "missing"; name: string | null }
  | { kind: "ready" }
  | { kind: "error"; message: string };

export function SetupGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>({ kind: "checking" });

  useEffect(() => {
    if (!fsaSupported()) {
      setState({ kind: "unsupported" });
      return;
    }
    (async () => {
      const saved = await getSavedHomebaseFolder();
      if (saved) {
        setState(await readyOrMissing(saved));
        return;
      }
      const hasSaved = await hasSavedHomebaseFolder();
      setState({ kind: hasSaved ? "reconnect" : "first-run" });
    })();
  }, []);

  const chooseFolder = async () => {
    try {
      await pickHomebaseFolder();
      // A folder that already has a homebase.config.json belongs to
      // a returning user (or a shared/migrated folder): don't offer
      // the first-run practice chooser or we'd overwrite their setup.
      // Only brand-new folders get the starter-practice step.
      const existing = await readConfig();
      setState({ kind: existing.kind === "ok" ? "ready" : "choose-practice" });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setState({ kind: "error", message: String(err) });
    }
  };

  if (state.kind === "ready") return <>{children}</>;
  if (state.kind === "checking") return null;

  if (state.kind === "choose-practice") {
    return (
      <StarterPracticeChooser
        presets={layoutPresets()}
        defaultPresetId={DEFAULT_PRESET_ID}
        onChoose={async (preset) => {
          try {
            await writeConfig(configFromPreset(preset));
            setState({ kind: "ready" });
          } catch (err) {
            setState({ kind: "error", message: String(err) });
          }
        }}
      />
    );
  }

  return (
    <Doorway>
      {state.kind === "unsupported" && <UnsupportedBrowser mobile={isMobileBrowser()} />}

      {state.kind === "first-run" && (
        <>
          <WhatHomebaseIs />
          <p>
            <strong>To start, choose a folder.</strong> Everything you write is saved there as plain
            text files. There is no account, and nothing is uploaded. A new folder named{" "}
            <code>Homebase</code> in your home folder works well.
          </p>
          <button type="button" onClick={chooseFolder} className="action">
            Choose folder
          </button>
          <a href={WELCOME_URL} className="doorway__link">
            See a full example
          </a>
        </>
      )}

      {state.kind === "reconnect" && (
        <>
          <h1>Welcome back.</h1>
          <p>
            Your browser needs you to re-confirm access to your Homebase folder. Click below to
            reconnect. You shouldn&rsquo;t need to pick the folder again.
          </p>
          <button
            type="button"
            onClick={async () => {
              const handle = await requestHomebaseFolderPermission();
              if (handle) {
                setState(await readyOrMissing(handle));
                return;
              }
              // Permission still denied. Fall back to picking again (rare:
              // e.g. user revoked or deleted the folder).
              setState({ kind: "first-run" });
            }}
            className="action"
          >
            Reconnect
          </button>
        </>
      )}

      {state.kind === "missing" && <MissingFolder name={state.name} onChoose={chooseFolder} />}

      {state.kind === "error" && (
        <>
          <h1>Something went wrong.</h1>
          <p>
            <code>{state.message}</code>
          </p>
          <button type="button" onClick={() => setState({ kind: "first-run" })} className="action">
            Try again
          </button>
        </>
      )}
    </Doorway>
  );
}

async function readyOrMissing(handle: FileSystemDirectoryHandle): Promise<GateState> {
  // Any failure other than "not found" falls through to the app, whose own
  // error screens name it; the gate only owns the missing-folder case.
  const reachable = await folderIsReachable(handle).catch(() => true);
  if (reachable) return { kind: "ready" };
  return { kind: "missing", name: await savedHomebaseFolderName() };
}

/**
 * Shown when the remembered folder has been moved, renamed, or deleted. The
 * browser still reports permission as granted and reads of single files as
 * "no such file", so letting the app render would show every note blank,
 * which looks like lost writing. Exported for tests.
 */
export function MissingFolder({ name, onChoose }: { name: string | null; onChoose: () => void }) {
  return (
    <>
      <h1>Homebase can&rsquo;t find your folder.</h1>
      <p>
        {name ? (
          <>
            The folder named <code>{name}</code> is
          </>
        ) : (
          <>Your Homebase folder is</>
        )}{" "}
        no longer where it was. It may have been moved, renamed, or deleted, or it lives on a drive
        that isn&rsquo;t connected.
      </p>
      <p>
        Homebase never deletes your files, so your writing is wherever the folder went. Choose the
        folder again to pick up where you left off, or choose a new one to start fresh.
      </p>
      <button type="button" onClick={onChoose} className="action">
        Choose folder
      </button>
    </>
  );
}

/** What a stranger needs before being asked for anything. */
function WhatHomebaseIs() {
  const layers = daylightAt(hourOf(useNow())).layers;
  return (
    <>
      <h1>Homebase is a journal structured by time.</h1>
      <p>
        Write a little about today, with your plans, goals and values close by. One person&rsquo;s
        might say:
      </p>
      <dl className="doorway__example">
        {EXAMPLE.map(({ layer, text }) => {
          const color = layers[LAYERS.indexOf(layer)];
          return (
            <div key={layer} style={{ background: css(color), color: css(textOn(color)) }}>
              <dt>{LAYER_TITLE[layer]}</dt>
              <dd>{text}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}

const EXAMPLE: { layer: LayerId; text: string }[] = [
  { layer: "day", text: "Walked to the reservoir. Nobody there." },
  { layer: "week", text: "Rest is the work this week." },
  { layer: "life-values", text: "Pay attention. Tell the truth early." },
];

/**
 * Shown where the File System Access API is missing: phones, Safari, Firefox.
 * Most people who are sent the link land here, so it says what Homebase is
 * before how to open it. Safari and Firefox have declined to implement the
 * API, so the copy must not say "not yet". Exported for tests.
 */
export function UnsupportedBrowser({ mobile }: { mobile: boolean }) {
  const [copied, setCopied] = useState(false);
  const canCopy = typeof navigator !== "undefined" && !!navigator.clipboard;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(APP_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (permissions, insecure context). The address is
      // printed below regardless, so there's nothing to recover from.
    }
  };

  return (
    <>
      <WhatHomebaseIs />
      {mobile ? (
        <p>
          <strong>To use it, open homebase.you on a computer</strong> in Chrome, Edge, Brave or Arc.
          It saves your writing to a folder there, which no phone or tablet browser can do.
        </p>
      ) : (
        <p>
          <strong>To use it, open homebase.you in Chrome, Edge, Brave, Arc or Opera.</strong> It
          saves your writing to a folder on your computer, which Safari and Firefox have chosen not
          to support.
        </p>
      )}
      <div className="doorway__actions">
        {canCopy && (
          <button type="button" onClick={copyLink} className="action">
            {copied ? "Copied" : "Copy link"}
          </button>
        )}
        <a href={WELCOME_URL} className="action action--quiet">
          See a full example
        </a>
      </div>
    </>
  );
}

/**
 * First-run starter-practice picker. Presentational and exported so it can
 * be tested without the File System Access plumbing that wraps SetupGate.
 * A practice is just a named section layout; the highlighted default is
 * "Morning ritual", so a user who clicks Start without touching anything
 * gets today's behavior.
 */
export function StarterPracticeChooser({
  presets,
  defaultPresetId,
  onChoose,
}: {
  presets: LayoutPreset[];
  defaultPresetId: string;
  onChoose: (preset: LayoutPreset) => void;
}) {
  const [selectedId, setSelectedId] = useState(defaultPresetId);
  const [busy, setBusy] = useState(false);
  const selected = presets.find((p) => p.id === selectedId) ?? presets[0];

  return (
    <Doorway>
      <h1>Pick a starter practice.</h1>
      <p>
        This sets up the sections on your daily page. It&rsquo;s just a starting point: you can
        rename, reorder, add, or remove sections any time from Customize.
      </p>

      <fieldset className="doorway__choices">
        <legend className="sr-only">Starter practice</legend>
        {presets.map((preset) => {
          const active = preset.id === selected.id;
          return (
            <label key={preset.id}>
              <input
                type="radio"
                name="starter-practice"
                value={preset.id}
                checked={active}
                onChange={() => setSelectedId(preset.id)}
              />
              <strong>{preset.title}</strong>
              <span>{preset.description}</span>
            </label>
          );
        })}
      </fieldset>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          onChoose(selected);
        }}
        className="action"
      >
        {busy ? "Setting up…" : `Start with ${selected.title}`}
      </button>
    </Doorway>
  );
}
