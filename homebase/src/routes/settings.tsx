// /settings — customize your homebase.
//
// Reorder, add, remove, and now (per #50) edit per-slot internals
// (title, prompt, hints, state label) inline. The slot's `id` stays
// read-only because it's tied to day-file `## headers`; renaming the
// id would orphan the user's history.
//
// Edits debounce-save: the local form state holds whatever the user is
// typing, and ~400ms after the last keystroke we flush to the config
// store (which writes to disk).

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ConfigWriteErrorBanner } from "../components/ConfigWriteErrorBanner";
import { FolderSection } from "../components/FolderSection";
import { Room } from "../components/Room";
import { useRitualStore } from "../store/ritual";
import { layoutPresets, sectionName, type LayoutPreset } from "../lib/config";
import type {
  BriefingConfig,
  HomebaseConfig,
  PromptSlotConfig,
  SlotConfig,
  WorkspaceSlotConfig,
} from "../lib/config";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

const SAVE_DEBOUNCE_MS = 400;

function SettingsPage() {
  const navigate = useNavigate();
  const config = useRitualStore((s) => s.config);
  const loaded = useRitualStore((s) => s.loaded);
  const loadToday = useRitualStore((s) => s.loadToday);
  const updateConfig = useRitualStore((s) => s.updateConfig);
  const resetToDefaults = useRitualStore((s) => s.resetToDefaults);
  const configWriteError = useRitualStore((s) => s.configWriteError);

  useEffect(() => {
    if (!loaded) void loadToday();
  }, [loaded, loadToday]);

  if (!loaded || !config) {
    return null;
  }

  const reorderTo = async (newOrder: string[]) => {
    await updateConfig((c) => {
      const byId = new Map(c.slots.map((s) => [s.id, s]));
      const next = newOrder.map((id) => byId.get(id)).filter((s): s is SlotConfig => Boolean(s));
      return { ...c, slots: next };
    });
  };

  const addSlot = async (kind: "prompt" | "workspace") => {
    await updateConfig((c) => ({
      ...c,
      slots: [...c.slots, makeNewSlot(kind, c)],
    }));
  };

  const removeSlot = async (id: string) => {
    await updateConfig((c) => ({
      ...c,
      slots: c.slots.filter((s) => s.id !== id),
    }));
  };

  const replaceSlot = async (id: string, next: SlotConfig) => {
    await updateConfig((c) => ({
      ...c,
      slots: c.slots.map((s) => (s.id === id ? next : s)),
    }));
  };

  // Apply a starter practice: replace the whole section list with the
  // preset's layout. The briefing (quotes + enabled) is left alone so the
  // user's quote rotation survives a practice switch.
  const applyPreset = async (preset: LayoutPreset) => {
    await updateConfig((c) => ({
      ...c,
      slots: preset.slots.map((slot) => ({ ...slot })),
    }));
  };

  return (
    <Room
      title="Customize your homebase"
      onHome={() => navigate({ to: "/" })}
      intro="Reorder, edit, or remove sections. Changes save automatically next to your day files."
    >
      <div className="room__columns room__columns--customize">
        <div className="stack">
          {configWriteError && <ConfigWriteErrorBanner />}
          <section className="stack">
            <h2>Your daily page</h2>
            <SlotList
              slots={config.slots}
              onReorder={reorderTo}
              onRemove={removeSlot}
              onReplace={replaceSlot}
            />
            <div className="room__actions">
              <button
                type="button"
                className="action action--quiet"
                onClick={() => void addSlot("prompt")}
              >
                Add a writing prompt
              </button>
              <button
                type="button"
                className="action action--quiet"
                onClick={() => void addSlot("workspace")}
              >
                Add a workspace
              </button>
            </div>
          </section>
          <BriefingSection
            briefing={config.briefing}
            onChange={(next) => void updateConfig((c) => ({ ...c, briefing: next }))}
          />
        </div>
        <div className="stack">
          <PresetSection onApply={(preset) => void applyPreset(preset)} />
          <FolderSection />
          <ResetSection onReset={() => void resetToDefaults()} />
        </div>
      </div>
    </Room>
  );
}

function ResetSection({ onReset }: { onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="card card--problem">
        <p>
          Reset to defaults? This will replace your current sections and briefing with the standard
          starter set. Your day-file content will be left alone.
        </p>
        <div className="room__actions">
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              onReset();
            }}
            className="action action--danger"
          >
            Yes, reset
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="action action--quiet"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <button type="button" className="room__reset" onClick={() => setConfirming(true)}>
      Reset to defaults
    </button>
  );
}

/**
 * "Apply a starter practice" swaps the whole section list for a named
 * preset's layout. Exported so it can be tested without the settings-page
 * store plumbing. Applying is destructive to the current sections (it
 * replaces them), so it confirms first, mirroring "Reset to defaults".
 * The briefing is left untouched by the apply.
 */
export function PresetSection({ onApply }: { onApply: (preset: LayoutPreset) => void }) {
  const presets = layoutPresets();
  const [pending, setPending] = useState<LayoutPreset | null>(null);

  return (
    <section className="card">
      <h2>Starter practices</h2>
      <p>
        Swap in a ready-made set of sections. Applying one replaces your current sections; your
        briefing and day-file content are left alone.
      </p>

      <ul className="practices">
        {presets.map((preset) => (
          <li key={preset.id}>
            <div>
              <strong>{preset.title}</strong>
              <p>{preset.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setPending(preset)}
              className="action action--quiet"
            >
              Apply
            </button>
          </li>
        ))}
      </ul>

      {pending && (
        <div className="ask">
          <p>
            Apply &ldquo;{pending.title}&rdquo;? This replaces your current sections with that
            practice&rsquo;s layout. Your briefing and day-file content are left alone.
          </p>
          <div className="room__actions">
            <button
              type="button"
              onClick={() => {
                const preset = pending;
                setPending(null);
                onApply(preset);
              }}
              className="action action--danger"
            >
              Yes, apply
            </button>
            <button type="button" onClick={() => setPending(null)} className="action action--quiet">
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function BriefingSection({
  briefing,
  onChange,
}: {
  briefing: BriefingConfig;
  onChange: (next: BriefingConfig) => void;
}) {
  // Local mirror of the textarea so keystrokes feel responsive. Debounced
  // flush keeps disk writes off the keystroke path.
  const [quotesText, setQuotesText] = useState(briefing.quotes.join("\n"));

  useEffect(() => {
    setQuotesText(briefing.quotes.join("\n"));
  }, [briefing.quotes]);

  useEffect(() => {
    const parsed = quotesText
      .split("\n")
      .map((q) => q.trim())
      .filter((q) => q.length > 0);
    if (arraysEqual(parsed, briefing.quotes)) return;

    const t = setTimeout(() => {
      onChange({ ...briefing, quotes: parsed });
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [quotesText, briefing, onChange]);

  return (
    <section className="card">
      <h2>Briefing</h2>

      <label className="check">
        <input
          type="checkbox"
          checked={briefing.enabled}
          onChange={(e) => onChange({ ...briefing, enabled: e.target.checked })}
        />
        Show a daily quote at the top of your daily page
      </label>

      <div className="field">
        <strong>Quotes (one per line)</strong>
        <textarea
          value={quotesText}
          onChange={(e) => setQuotesText(e.target.value)}
          rows={6}
          placeholder={
            briefing.quotes.length === 0
              ? "Add quotes you want to see each day. One rotates in by date."
              : ""
          }
          aria-label="Quotes, one per line"
        />
      </div>
    </section>
  );
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function SlotList({
  slots,
  onReorder,
  onRemove,
  onReplace,
}: {
  slots: SlotConfig[];
  onReorder: (newOrder: string[]) => void;
  onRemove: (id: string) => void;
  onReplace: (id: string, next: SlotConfig) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = slots.findIndex((s) => s.id === active.id);
    const newIndex = slots.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const newOrder = arrayMove(slots, oldIndex, newIndex).map((s) => s.id);
    onReorder(newOrder);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={slots.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <ul className="slots">
          {slots.map((slot) => (
            <SlotRow
              key={slot.id}
              slot={slot}
              expanded={expandedId === slot.id}
              onToggleExpand={() => setExpandedId(expandedId === slot.id ? null : slot.id)}
              onRemove={() => onRemove(slot.id)}
              onReplace={(next) => onReplace(slot.id, next)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SlotRow({
  slot,
  expanded,
  onToggleExpand,
  onRemove,
  onReplace,
}: {
  slot: SlotConfig;
  expanded: boolean;
  onToggleExpand: () => void;
  onRemove: () => void;
  onReplace: (next: SlotConfig) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: slot.id,
  });
  const [confirming, setConfirming] = useState(false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const displayTitle = sectionName(slot);

  return (
    <li ref={setNodeRef} style={style} className="slot">
      <div className="slot__row">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
          className="slot__grip"
        >
          <svg viewBox="0 0 10 16" width="10" height="16" fill="currentColor" aria-hidden="true">
            {[2, 8, 14].map((y) => (
              <path key={y} d={`M0 ${y - 1.5}h3v3h-3zM7 ${y - 1.5}h3v3h-3z`} />
            ))}
          </svg>
        </button>
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="slot__title"
        >
          <span>
            <strong>{displayTitle}</strong>
            <small>{slot.kind === "prompt" ? "Prompt" : "Workspace"}</small>
          </span>
          <span className="slot__edit">{expanded ? "Close" : "Edit"}</span>
        </button>
        {confirming ? (
          <div className="slot__confirm">
            <span>Remove?</span>
            <button type="button" onClick={onRemove} className="action action--danger">
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="action action--quiet"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            aria-label={`Remove ${displayTitle}`}
            onClick={() => setConfirming(true)}
            className="remove"
          >
            <Cross />
          </button>
        )}
      </div>

      {expanded && (
        <div className="slot__form">
          <SlotEditForm slot={slot} onChange={onReplace} />
        </div>
      )}
    </li>
  );
}

function SlotEditForm({
  slot,
  onChange,
}: {
  slot: SlotConfig;
  onChange: (next: SlotConfig) => void;
}) {
  // Local form state — what the user sees while typing. Debounced flush
  // to onChange below.
  const [draft, setDraft] = useState<SlotConfig>(slot);
  const [titleError, setTitleError] = useState<string | null>(null);

  // Sync external changes (e.g. another tab writes a config update) into
  // the form. Compares serialized values to avoid a feedback loop where
  // every flush re-syncs.
  useEffect(() => {
    setDraft(slot);
  }, [slot]);

  // Debounced flush. Only persists when the title is non-empty (workspace
  // requires title; prompt's title is optional but if present must be
  // non-empty when set — empty string would render as no title, which is
  // fine, so we allow). For workspaces, an empty title is rejected.
  useEffect(() => {
    if (draft === slot) return;

    const isInvalid =
      draft.kind === "workspace" &&
      (typeof draft.title !== "string" || draft.title.trim().length === 0);

    if (isInvalid) {
      setTitleError("Title can't be empty");
      return;
    }
    setTitleError(null);

    const t = setTimeout(() => {
      onChange(draft);
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [draft, slot, onChange]);

  return (
    <>
      <Field label="Title">
        <input
          type="text"
          value={draft.title ?? ""}
          onChange={(e) => setDraft({ ...draft, title: e.target.value } as SlotConfig)}
        />
        {titleError && <p className="problem">{titleError}</p>}
        <p>
          Saved in your files as <code>{draft.id}</code>
        </p>
      </Field>

      {draft.kind === "prompt" ? (
        <PromptFields draft={draft} onChange={(d) => setDraft(d)} />
      ) : (
        <WorkspaceFields draft={draft} onChange={(d) => setDraft(d)} />
      )}
    </>
  );
}

function PromptFields({
  draft,
  onChange,
}: {
  draft: PromptSlotConfig;
  onChange: (d: PromptSlotConfig) => void;
}) {
  return (
    <>
      <Field label="Prompt">
        <textarea
          value={draft.prompt}
          rows={2}
          onChange={(e) => onChange({ ...draft, prompt: e.target.value })}
        />
      </Field>
      <HintsEditor
        hints={draft.hints ?? []}
        onChange={(hints) => onChange({ ...draft, hints: hints.length > 0 ? hints : undefined })}
      />
    </>
  );
}

function WorkspaceFields({
  draft,
  onChange,
}: {
  draft: WorkspaceSlotConfig;
  onChange: (d: WorkspaceSlotConfig) => void;
}) {
  return (
    <>
      <Field label="Header label">
        <input
          type="text"
          value={draft.stateLabel ?? ""}
          placeholder="e.g. Goals, Working on, Repertoire"
          onChange={(e) =>
            onChange({
              ...draft,
              stateLabel: e.target.value.length > 0 ? e.target.value : undefined,
            })
          }
        />
        <p>
          Shown above the saved area, so you know what it is for. Defaults to “Editable and
          persistent” if left empty.
        </p>
      </Field>
      <Field label="Today prompt (optional)">
        <textarea
          value={draft.prompt ?? ""}
          rows={2}
          placeholder="Leave empty to skip the today writing field"
          onChange={(e) =>
            onChange({
              ...draft,
              prompt: e.target.value.length > 0 ? e.target.value : undefined,
            })
          }
        />
      </Field>
    </>
  );
}

function HintsEditor({
  hints,
  onChange,
}: {
  hints: string[];
  onChange: (hints: string[]) => void;
}) {
  return (
    <Field label="Hints">
      <div className="hints">
        {hints.map((h, i) => (
          <div key={i}>
            <input
              type="text"
              value={h}
              onChange={(e) => {
                const next = [...hints];
                next[i] = e.target.value;
                onChange(next);
              }}
            />
            <button
              type="button"
              onClick={() => onChange(hints.filter((_, j) => j !== i))}
              aria-label={`Remove hint ${h || `#${i + 1}`}`}
              className="remove"
            >
              <Cross />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...hints, ""])} className="hints__add">
          Add hint
        </button>
      </div>
    </Field>
  );
}

function Cross() {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
      <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <strong>{label}</strong>
      {children}
    </label>
  );
}

/** Generate a unique id for a new slot of the given kind. */
export function makeNewSlot(kind: "prompt" | "workspace", current: HomebaseConfig): SlotConfig {
  const prefix = kind;
  const taken = new Set(current.slots.map((s) => s.id));
  let n = 1;
  while (taken.has(`${prefix}-${n}`)) n++;
  const id = `${prefix}-${n}`;

  if (kind === "prompt") {
    const slot: PromptSlotConfig = {
      id,
      kind: "prompt",
      title: "New prompt",
      prompt: "What's on your mind?",
    };
    return slot;
  }
  const slot: WorkspaceSlotConfig = {
    id,
    kind: "workspace",
    title: "New workspace",
  };
  return slot;
}
