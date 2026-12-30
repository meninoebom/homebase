// The surface of the home page: a sheet that shows the start of what you have
// written today and opens the day page.

import { LAYER_TITLE } from "./Strata";
import { extractCollapsedPreview } from "../lib/markdown-preview";
import { useRitualStore } from "../store/ritual";

const MAX_LINES = 3;

export function TodayPanel({ now, onOpen }: { now: Date; onOpen: () => void }) {
  const config = useRitualStore((s) => s.config);
  const drafts = useRitualStore((s) => s.drafts);

  const written = (config?.slots ?? [])
    .map((slot) => ({
      id: slot.id,
      title: slot.title,
      line: extractCollapsedPreview(drafts[slot.id] ?? ""),
    }))
    .filter((entry) => entry.line);
  const dateline = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      <h2 tabIndex={-1}>{LAYER_TITLE.day}</h2>
      <p className="strata__period">{dateline}</p>
      <button type="button" className="strata__sheet" onClick={onOpen}>
        {written.length === 0 ? (
          <span className="strata__prompt">What’s on your mind?</span>
        ) : (
          <span className="strata__entries">
            {written.slice(0, MAX_LINES).map((entry) => (
              <span key={entry.id} className="strata__entry">
                {entry.title && <strong>{entry.title}</strong>}
                <span>{entry.line}</span>
              </span>
            ))}
          </span>
        )}
        <span className="strata__write">{written.length === 0 ? "Write" : "Keep writing"}</span>
      </button>
    </>
  );
}
