// SectionPreview — the expanded body of a strategic accordion row.
//
// A read-only projection of the row's markdown: each list sits under its own
// label. "Open" drills into the full editor at /horizon/:id.

import { ProgressMark } from "./ProgressMark";
import type { Horizon } from "../lib/period-key";
import { extractSections, type PreviewItem, type PreviewSection } from "../lib/markdown-preview";

const MAX_ITEMS_PER_LIST = 10;

interface Props {
  horizon: Horizon;
  content: string;
  onOpen: () => void;
}

export function SectionPreview({ horizon, content, onOpen }: Props) {
  const sections = extractSections(content);
  const isTimeBound = horizon === "year" || horizon === "month" || horizon === "week";

  return (
    <div className="pt-2">
      {isTimeBound && <ProgressMark horizon={horizon} />}

      <div className="flex max-w-[680px] flex-col gap-9">
        {sections.map((section, i) => (
          <SectionBlock key={i} section={section} />
        ))}
      </div>

      <div className="mt-8">
        <OpenButton onClick={onOpen} />
      </div>
    </div>
  );
}

function SectionBlock({ section }: { section: PreviewSection }) {
  const { heading, intro, items, ordered } = section;
  const label = heading ?? (items.length > 0 ? intro : null);
  const prose = label === intro ? null : intro;
  const visibleItems = items.slice(0, MAX_ITEMS_PER_LIST);
  const hiddenCount = items.length - visibleItems.length;
  const List = ordered ? "ol" : "ul";

  return (
    <section>
      {label && (
        <h3
          className="m-0 mb-3"
          style={{
            fontSize: "21px",
            fontWeight: 600,
            lineHeight: 1.3,
            letterSpacing: "-0.015em",
            color: "var(--ink-1)",
          }}
        >
          {label}
        </h3>
      )}
      {prose && (
        <p
          className="m-0 mb-3"
          style={{ fontSize: "18px", lineHeight: 1.5, color: "var(--ink-2)" }}
        >
          {prose}
        </p>
      )}
      {visibleItems.length > 0 && (
        <List
          className={`m-0 flex flex-col gap-2 pl-6 marker:text-[var(--accent-2)] ${
            ordered ? "list-decimal" : "list-disc"
          }`}
          style={{ fontSize: "18px", lineHeight: 1.5, color: "var(--ink-2)" }}
        >
          {visibleItems.map((item, i) => (
            <PreviewLine key={i} item={item} />
          ))}
        </List>
      )}
      {hiddenCount > 0 && (
        <p
          className="m-0 mt-2 pl-7"
          style={{ fontSize: "15px", fontWeight: 500, color: "var(--ink-3)" }}
        >
          {hiddenCount} more
        </p>
      )}
    </section>
  );
}

function PreviewLine({ item }: { item: PreviewItem }) {
  if (item.done === null) return <li className="pl-1">{item.text}</li>;
  return (
    <li className="-ml-6 flex list-none items-baseline gap-3">
      <span
        role="img"
        aria-label={item.done ? "Done" : "Not done"}
        className="inline-grid h-[17px] w-[17px] shrink-0 translate-y-[3px] place-items-center rounded-[4px] border-2 border-current"
      >
        {item.done && (
          <svg viewBox="0 0 12 12" className="h-[11px] w-[11px]" aria-hidden="true">
            <path
              d="M2 6.5 5 9.5 10 2.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
      <span className={item.done ? "line-through" : undefined}>{item.text}</span>
    </li>
  );
}

function OpenButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex cursor-pointer items-center gap-[10px] border-0 bg-transparent p-0 py-1 text-[15px] font-bold text-[var(--accent-1)] transition-colors hover:text-[var(--accent-1-hover)]"
      style={{ fontFamily: "var(--font-sans-ui)" }}
    >
      Open
      <span
        aria-hidden="true"
        className="text-[18px] font-medium transition-transform duration-200 group-hover:translate-x-[2px]"
      >
        →
      </span>
    </button>
  );
}
