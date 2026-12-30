// /day — today's writing surface. The Day-row portal on / lands here.
//
// Renamed from /morning on 2026-05-15 because the page isn't necessarily
// a "morning ritual" — it's the day's working page. Same component, new
// name. The /morning path is retired (no redirect — the only caller was
// the Day-row portal on /, which now points here).

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { ConflictNotice } from "../components/ConflictNotice";
import { DayLoadError } from "../components/DayLoadError";
import { FeedbackLink, FeedbackModal } from "../components/FeedbackModal";
import { FolderAccessError } from "../components/FolderAccessError";
import { PromptSlot } from "../components/PromptSlot";
import { SheetPage } from "../components/Room";
import { WorkspaceSlot } from "../components/WorkspaceSlot";
import { useRitualStore } from "../store/ritual";
import { sectionName, type HomebaseConfig, type SlotConfig } from "../lib/config";
import { PeriodKey } from "../lib/period-key";
import { StrategyFs } from "../lib/strategy-fs";
import { gatherResurfacing, type Resurfaced } from "../lib/reflect/resurface";

export const Route = createFileRoute("/day")({
  validateSearch: ({ section }: Record<string, unknown>): { section?: string } =>
    typeof section === "string" ? { section } : {},
  component: DayPage,
});

/**
 * Footer status text. A failed autosave must not keep showing the stale
 * "saved …" label — surface the failure instead. Pure + exported for testing.
 */
export function saveFooterText(saving: boolean, saveError: boolean, savedLabel: string): string {
  if (saving) return "saving…";
  if (saveError) return "couldn’t save — check your folder";
  return savedLabel;
}

function DayPage() {
  const { section } = Route.useSearch();
  const navigate = useNavigate();
  // The section that was opened from the home page takes the cursor when its
  // editor mounts, and again if loading today's file replaces that editor.
  // Once the person does anything, a replaced editor must not pull it back.
  const arriving = useRef(section);
  const settle = () => {
    arriving.current = undefined;
  };
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const loadToday = useRitualStore((s) => s.loadToday);
  const setDraft = useRitualStore((s) => s.setDraft);
  const saveNow = useRitualStore((s) => s.saveNow);
  const resetToDefaults = useRitualStore((s) => s.resetToDefaults);
  const saving = useRitualStore((s) => s.saving);
  const saveError = useRitualStore((s) => s.saveError);
  const lastSavedAt = useRitualStore((s) => s.lastSavedAt);
  const drafts = useRitualStore((s) => s.drafts);
  const loaded = useRitualStore((s) => s.loaded);
  const config = useRitualStore((s) => s.config);
  const configError = useRitualStore((s) => s.configError);
  const draftsError = useRitualStore((s) => s.draftsError);
  const accessError = useRitualStore((s) => s.accessError);
  const date = useRitualStore((s) => s.date);
  const revisions = useRitualStore((s) => s.revisions);
  const conflictFile = useRitualStore((s) => s.conflictFile);
  const dismissConflict = useRitualStore((s) => s.dismissConflict);

  useEffect(() => {
    // loadToday surfaces every read/write failure internally — config content
    // (configError), day-file read (draftsError), and folder access
    // (accessError) — and never rejects, so `void` is safe here.
    void loadToday();
  }, [loadToday]);

  // Auto-save 800ms after the last keystroke. saveNow itself does nothing
  // unless a draft changed, and refuses to write over a day that failed to
  // load or into a folder it can't reach.
  useEffect(() => {
    const timer = setTimeout(() => {
      void saveNow();
    }, 800);
    return () => clearTimeout(timer);
  }, [drafts, saveNow]);

  // Leaving the page inside that 800ms must not drop the last words typed.
  useEffect(() => () => void saveNow(), [saveNow]);

  // Folder unreachable is the most fundamental failure (config + drafts both
  // depend on it), so check it before the content-level recovery screens.
  if (accessError) {
    return <FolderAccessError onRetry={() => void loadToday()} />;
  }

  if (configError) {
    return <ConfigRecoveryScreen error={configError} onReset={() => void resetToDefaults()} />;
  }

  if (draftsError) {
    return <DayLoadError onRetry={() => void loadToday()} />;
  }

  // The dateline shows the day the page is pinned to, which after midnight
  // can be yesterday until the page rolls over.
  const today = date ? new Date(`${date}T12:00:00`) : new Date();
  const dateline = today.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const savedLabel = lastSavedAt
    ? `saved ${new Date(lastSavedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }).toLowerCase()}`
    : "";

  const status = saveFooterText(saving, saveError, savedLabel);

  return (
    <SheetPage
      layer="day"
      onHome={() => navigate({ to: "/" })}
      onPointerDownCapture={settle}
      onKeyDownCapture={settle}
      actions={
        <>
          <button type="button" onClick={() => navigate({ to: "/settings" })}>
            Customize
          </button>
          <FeedbackLink onOpen={() => setFeedbackOpen(true)} />
        </>
      }
    >
      <h1>{dateline}</h1>
      <div className="day__context">
        <WeekCompass onOpenWeek={() => navigate({ to: "/horizon/$id", params: { id: "week" } })} />
        {loaded && config && <BriefingPanel config={config} />}
        <ResurfacePanel />
      </div>

      {conflictFile && <ConflictNotice file={conflictFile} onDismiss={dismissConflict} />}

      {loaded && config && config.slots.length === 0 && (
        <EmptyState onCustomize={() => navigate({ to: "/settings" })} />
      )}

      {loaded &&
        config?.slots.map((slot) => (
          <section key={slot.id} className="day__section">
            {(slot.title || config.slots.length > 1) && <h2>{sectionName(slot)}</h2>}
            <SlotRenderer
              key={`${date}:${revisions[slot.id] ?? 0}`}
              slot={slot}
              initialDraft={drafts[slot.id] ?? ""}
              onDraft={(body) => setDraft(slot.id, body)}
              autoFocus={arriving.current === slot.id}
            />
          </section>
        ))}

      {status && (
        <p
          className="layer-page__saved"
          style={!saving && saveError ? { color: "#a3230f" } : undefined}
        >
          {status}
        </p>
      )}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </SheetPage>
  );
}

export function EmptyState({ onCustomize }: { onCustomize: () => void }) {
  return (
    <div className="day__section grid justify-items-start gap-3">
      <h2>Your day has no sections yet.</h2>
      <p data-testid="slot-gloss" className="max-w-[56ch] text-body">
        A section is a named part of your day: a prompt, a running workspace, or anything you want
        to keep in view.
      </p>
      <button type="button" onClick={onCustomize} className="action mt-2">
        Customize your homebase
      </button>
    </div>
  );
}

function SlotRenderer({
  slot,
  ...rest
}: {
  slot: SlotConfig;
  initialDraft: string;
  onDraft: (body: string) => void;
  autoFocus: boolean;
}) {
  if (slot.kind === "prompt") {
    return <PromptSlot config={slot} {...rest} />;
  }
  return <WorkspaceSlot config={slot} {...rest} />;
}

function BriefingPanel({ config }: { config: HomebaseConfig }) {
  if (!config.briefing.enabled || config.briefing.quotes.length === 0) return null;
  // Stable hash on today's date — same quote all day, rotates daily.
  const today = todayKey();
  const idx = stableHash(today) % config.briefing.quotes.length;
  const quote = config.briefing.quotes[idx];

  return (
    <div>
      {/* No "generated" tag here: nothing generates this. The quotes are a list
          the user edits in Customize, and the app's claim is that no model
          runs in it. */}
      <h2>Briefing</h2>
      <p>“{quote}”</p>
    </div>
  );
}

/**
 * Week compass strip. Newport's multi-scale planning works because each scale
 * is written while looking at the scale above it, but the day page never
 * showed the week intention after Monday. This surfaces the week horizon's
 * first line as a single quiet strip near the dateline, clickable through to
 * the week horizon. Context, not a second headline: it renders nothing when
 * the week file is empty or missing.
 *
 * Exported so day.test.tsx can render it against StrategyFs directly without
 * standing up the router.
 */
export function WeekCompass({ onOpenWeek }: { onOpenWeek: () => void }) {
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const key = PeriodKey.current("week");
        if (!key) return;
        await StrategyFs.init();
        const content = await StrategyFs.read(`week-${key}.md`);
        const first = firstMeaningfulLine(content ?? "");
        if (!cancelled && first) setLine(first);
      } catch {
        // A read failure here is not worth interrupting the writing surface;
        // the strip is optional context. Fall through to rendering nothing.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!line) return null;

  return (
    <button type="button" onClick={onOpenWeek} title="Open this week">
      <strong>This week</strong>
      <span>{line}</span>
    </button>
  );
}

/** First non-empty line of a strategy file, skipping markdown headings. */
export function firstMeaningfulLine(content: string): string {
  for (const raw of content.split("\n")) {
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    if (trimmed.startsWith("#")) continue;
    return trimmed;
  }
  return "";
}

/**
 * "From your own pages": resurfaces a past daily entry in the muted register
 * near the briefing. This is the offline, zero-AI face of the "journal that
 * talks back" positioning: the user's own words, returned. Degrades silently
 * to nothing when there's no usable history (brand-new users).
 */
export function ResurfacePanel() {
  const [past, setPast] = useState<Resurfaced | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await gatherResurfacing();
        if (!cancelled) setPast(result);
      } catch {
        // Optional reflection: a read failure should never block the day page.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!past) return null;

  return (
    <div>
      <h2>{past.label}</h2>
      <p>{past.excerpt}</p>
    </div>
  );
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function stableHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function ConfigRecoveryScreen({
  error,
  onReset,
}: {
  error: { kind: "parse-error"; message: string } | { kind: "schema-error"; issues: string[] };
  onReset: () => void;
}) {
  return (
    <main className="trouble">
      <h1>Your homebase config has a problem</h1>
      <p>
        The file <code className="text-label">homebase.config.json</code> in your log directory
        couldn't be loaded. Until it's fixed or reset, your daily page can't render.
      </p>
      <p>You can also fix this by editing the file directly in any text editor.</p>

      {error.kind === "parse-error" ? (
        <pre className="w-full rounded-lg bg-[#fdeeea] p-4 font-mono text-small whitespace-pre-wrap text-[#841b0b]">
          {error.message}
        </pre>
      ) : (
        <ul className="w-full list-disc rounded-lg bg-[#fdeeea] p-4 pl-8 font-mono text-small text-[#841b0b]">
          {error.issues.map((issue, i) => (
            <li key={i}>{issue}</li>
          ))}
        </ul>
      )}

      <button type="button" onClick={onReset} className="action">
        Reset to defaults
      </button>
      <p className="text-label text-[#4a5058]">
        Resetting overwrites homebase.config.json with the standard sections. Your day-file content
        is untouched.
      </p>
    </main>
  );
}
