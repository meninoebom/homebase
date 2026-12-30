// /horizon/:id — full-page editor for one strategic horizon.
//
// Reached from a layer on the home page. Re-uses the same StrategyStore, MarkdownEditor,
// CarryOverBanner, HorizonInvitation, SaveIndicator, and useAutosave
// hook — the only thing this route adds is the page chrome (back link,
// title, large-scale layout) and the horizon-id parameter parsing.
//
// State preservation across the / → /horizon/:id round-trip is free
// because useStrategyStore is module-scoped (Zustand). Content edited here shows up
// immediately in the layer on the home page.

import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { CarryOverBanner } from "../components/CarryOverBanner";
import { ConflictNotice } from "../components/ConflictNotice";
import { HorizonInvitation } from "../components/HorizonInvitation";
import { HorizonLoadError } from "../components/HorizonLoadError";
import { MarkdownEditor } from "../components/MarkdownEditor";
import { SheetPage } from "../components/Room";
import { SaveIndicator } from "../components/SaveIndicator";
import { LAYER_TITLE } from "../components/Strata";
import { useAutosave } from "../hooks/useAutosave";
import { PeriodKey, type Horizon } from "../lib/period-key";
import { useStrategyStore } from "../store/strategy";

export const Route = createFileRoute("/horizon/$id")({
  component: HorizonEditorPage,
});

const VALID_HORIZONS: ReadonlySet<string> = new Set([
  "life-values",
  "life-goals",
  "year",
  "month",
  "week",
]);

function HorizonEditorPage() {
  const { id } = useParams({ from: "/horizon/$id" });
  const navigate = useNavigate();

  // Validate the route param before treating it as a Horizon. Bad ids
  // bounce back to /.
  useEffect(() => {
    if (!VALID_HORIZONS.has(id)) {
      navigate({ to: "/" });
    }
  }, [id, navigate]);

  if (!VALID_HORIZONS.has(id)) return null;
  const horizon = id as Horizon;

  return (
    <SheetPage layer={horizon} onHome={() => navigate({ to: "/", search: { at: horizon } })}>
      <EditorBody horizon={horizon} />
    </SheetPage>
  );
}

// Exported for testing: lets a test inject row state via useStrategyStore and
// assert the loadError branch renders the notice instead of the editor,
// without standing up the router (HorizonEditorPage owns useParams).
export function EditorBody({ horizon }: { horizon: Horizon }) {
  const row = useStrategyStore((s) => s.rows[horizon]);
  const expandRow = useStrategyStore((s) => s.expandRow);
  const setContent = useStrategyStore((s) => s.setContent);
  const clearCarryOver = useStrategyStore((s) => s.clearCarryOver);
  const dismissConflict = useStrategyStore((s) => s.dismissConflict);

  const { flushNow } = useAutosave(horizon);

  // First mount: trigger expandRow so the store loads content + carry-over.
  // The home page may have done this already; expandRow is idempotent
  // when loaded.
  useEffect(() => {
    if (!row.loaded) {
      // expandRow handles read errors internally (sets row.loadError); the
      // catch is a defensive backstop for anything unexpected.
      expandRow(horizon).catch((err) => console.error(err));
    }
  }, [horizon, row.loaded, expandRow]);

  // Flush on unmount. Reads the store at unmount time: a value captured at
  // mount would always say "nothing to save".
  useEffect(() => {
    return () => {
      useStrategyStore
        .getState()
        .flush(horizon)
        .catch(() => {});
    };
  }, [horizon]);

  const period = periodLabel(horizon);
  const showInvitation = !row.carryOver && row.loaded && row.content === "";

  return (
    <div>
      <h1>{LAYER_TITLE[horizon]}</h1>
      {period && <p className="layer-page__period">{period}</p>}

      <div className="layer-page__body">
        {row.loadError ? (
          // Read failed — render the warning, NOT the editor. Mounting the
          // editor here would invite the user to type into an empty buffer and
          // overwrite content that's merely unreadable right now (#80).
          <HorizonLoadError onRetry={() => expandRow(horizon).catch((err) => console.error(err))} />
        ) : (
          <>
            {row.conflictFile && (
              <ConflictNotice file={row.conflictFile} onDismiss={() => dismissConflict(horizon)} />
            )}
            {row.carryOver ? (
              <CarryOverBanner
                horizon={horizon}
                sourcePeriod={row.carryOver.sourcePeriod}
                onClear={() => clearCarryOver(horizon)}
              />
            ) : (
              showInvitation && <HorizonInvitation horizon={horizon} />
            )}

            {/* No editor placeholder: HorizonInvitation owns the empty state above
              the editor, and CarryOverBanner provides context post-load. The
              previous attempt to suppress the placeholder via a `showInvitation`
              ternary failed because MarkdownEditor's CodeMirror state captures
              the placeholder on first mount (useEffect with empty deps) — by
              the time `row.loaded` flipped to true, the placeholder was already
              baked in and could not be retracted. Dropping it entirely is the
              cleanest fix. */}
            <div className="relative max-w-[62ch]">
              <MarkdownEditor
                label={LAYER_TITLE[horizon]}
                value={row.content}
                onChange={(v) => setContent(horizon, v)}
                onSave={flushNow}
                autoFocus
              />
              <span className="absolute -right-2 bottom-0">
                <SaveIndicator status={row.saveStatus} />
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function periodLabel(horizon: Horizon): string {
  const key = PeriodKey.current(horizon);
  if (!key) return "";
  return PeriodKey.format(horizon, key);
}
