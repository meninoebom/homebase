// The surface of the home page: a sheet listing today's sections. Each row
// shows what you wrote there, or its question, and opens that section to write.

import { LAYER_TITLE } from "./Strata";
import { sectionName } from "../lib/config";
import { extractCollapsedPreview } from "../lib/markdown-preview";
import { useRitualStore } from "../store/ritual";

interface Props {
  now: Date;
  /** Opens the day page, with the cursor in a section if one was chosen. */
  onOpen: (section?: string) => void;
}

export function TodayPanel({ now, onOpen }: Props) {
  const loaded = useRitualStore((s) => s.loaded);
  const failed = useRitualStore((s) => !!s.configError || s.draftsError || s.accessError);
  const config = useRitualStore((s) => s.config);
  const drafts = useRitualStore((s) => s.drafts);

  const rows = (config?.slots ?? []).map((slot) => ({
    id: slot.id,
    name: sectionName(slot),
    question: slot.prompt ?? "",
    line: extractCollapsedPreview(drafts[slot.id] ?? ""),
  }));
  const next = rows.find((row) => !row.line)?.id;
  const dateline = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      <h2 tabIndex={-1}>{LAYER_TITLE.day}</h2>
      <p className="strata__period">{dateline}</p>
      <div className="today">
        <div className="today__rows" data-scroll>
          {loaded && (failed || rows.length === 0) && (
            <button type="button" className="today__row" onClick={() => onOpen()}>
              <span className="today__line">
                {failed ? "Today’s page couldn’t be opened." : "Your day has no sections yet."}
              </span>
              <span className="today__write">Open</span>
            </button>
          )}
          {loaded &&
            !failed &&
            rows.map((row) => (
              <button
                key={row.id}
                type="button"
                className="today__row"
                data-next={row.id === next}
                onClick={() => onOpen(row.id)}
              >
                {rows.length > 1 && <strong>{row.name}</strong>}
                <span className="today__line" data-written={!!row.line}>
                  {row.line || row.question}
                </span>
                <span className="today__write">{row.line ? "Keep writing" : "Write"}</span>
              </button>
            ))}
        </div>
      </div>
    </>
  );
}
