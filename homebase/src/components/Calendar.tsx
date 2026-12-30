// Looking back: a month of days on the left, the page you opened on the right.
// Each week shows what you meant to do beside the days it happened in.

import { parseISO } from "date-fns";
import { useRef, useState, type CSSProperties } from "react";
import { css, daylightAt, hourOf, skyBand, textOn } from "../lib/daylight";
import {
  firstLine,
  monthRows,
  pagesOf,
  searchJournal,
  shiftMonth,
  type Journal,
  type JournalPage,
} from "../lib/journal";
import { localDateISO } from "../lib/log";
import { readingLines } from "../lib/markdown-preview";
import { PeriodKey } from "../lib/period-key";

interface Props {
  journal: Journal;
  now: Date;
  /** `2026-12` */
  month: string;
  /** Key of the page being read, if one was chosen. */
  open: string | null;
  onMonth: (month: string) => void;
  onOpen: (page: JournalPage) => void;
  onHome: () => void;
  onWrite: () => void;
}

/** With less history than this, the two neighboring months are enough. */
const A_YEAR = 12;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const monthName = (month: string, options: Intl.DateTimeFormatOptions) =>
  parseISO(month).toLocaleDateString(undefined, options);

function pageTitle(page: JournalPage): string {
  if (page.kind !== "day") return PeriodKey.format(page.kind, page.key);
  return parseISO(page.key).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function skyStyle(hour: number | null): CSSProperties | undefined {
  if (hour === null) return undefined;
  const { skyTop } = daylightAt(hour);
  return { background: css(skyTop), color: css(textOn(skyTop)) };
}

export function Calendar(props: Props) {
  const { journal, now, month, open, onMonth, onOpen, onHome, onWrite } = props;
  const [query, setQuery] = useState("");
  const reader = useRef<HTMLElement>(null);

  const today = localDateISO(now);
  const thisMonth = today.slice(0, 7);
  const days = pagesOf(journal, "day");
  const months = [...new Set([...journal.values()].map((page) => page.starts.slice(0, 7)))].sort();
  const [firstMonth = thisMonth] = months;
  const latestInMonth: JournalPage | undefined = days
    .filter((page) => page.key.startsWith(month))
    .slice(-1)[0];
  const page = (open && journal.get(open)) || latestInMonth || journal.get(month);
  const intent = journal.get(month);
  const searching = query.trim().length > 1;

  const choose = (next: JournalPage) => {
    onOpen(next);
    // Below this width the page sits under the calendar, out of sight.
    if (window.matchMedia?.("(max-width: 1120px)").matches)
      reader.current?.scrollIntoView({ block: "start" });
  };

  const [top, bottom] = skyBand(hourOf(now));

  return (
    <main className="calendar">
      <header
        className="calendar__bar"
        style={{
          background: `linear-gradient(${css(top)}, ${css(bottom)})`,
          color: css(textOn(top)),
        }}
      >
        <button type="button" className="calendar__home" onClick={onHome}>
          <span aria-hidden="true">←</span> Homebase
        </button>
        <div className="calendar__title">
          <h1>{monthName(month, { month: "long", year: "numeric" })}</h1>
          {intent && (
            <button type="button" className="calendar__intent" onClick={() => choose(intent)}>
              {firstLine(intent)}
            </button>
          )}
        </div>
        <div className="calendar__controls">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a word"
            aria-label="Find a word in everything you’ve written"
          />
          {months.length > A_YEAR && (
            <select
              aria-label="Go to month"
              value={month}
              onChange={(e) => {
                setQuery("");
                onMonth(e.target.value);
              }}
            >
              {[...new Set([...months, month, thisMonth])]
                .sort()
                .reverse()
                .map((option) => (
                  <option key={option} value={option}>
                    {monthName(option, { month: "long", year: "numeric" })}
                  </option>
                ))}
            </select>
          )}
          {[-1, 1].map((by) => {
            const target = shiftMonth(month, by);
            return (
              <button
                key={by}
                type="button"
                disabled={by < 0 ? month <= firstMonth : month >= thisMonth}
                onClick={() => {
                  setQuery("");
                  onMonth(target);
                }}
              >
                {monthName(target, { month: "long" })}
              </button>
            );
          })}
        </div>
      </header>

      <div className="calendar__columns">
        {searching ? (
          <Results journal={journal} query={query} open={page?.key} onOpen={choose} />
        ) : (
          <section aria-label="Days">
            <div className="calendar__week calendar__weekdays" aria-hidden="true">
              <span />
              {WEEKDAYS.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
            {monthRows(month).map((row) => {
              const week = journal.get(row.key);
              return (
                <div key={row.key} className="calendar__week">
                  <div className="calendar__aim">
                    <span>Week {Number(row.key.slice(-2))}</span>
                    {week && (
                      <button
                        type="button"
                        aria-pressed={week === page}
                        onClick={() => choose(week)}
                      >
                        {firstLine(week)}
                      </button>
                    )}
                  </div>
                  {row.days.map((day, i) => (
                    <Day
                      key={day ?? i}
                      day={day}
                      page={day ? journal.get(day) : undefined}
                      isToday={day === today}
                      isOpen={!!page && day === page.key}
                      onOpen={choose}
                      onWrite={onWrite}
                    />
                  ))}
                </div>
              );
            })}
            <p className="calendar__note">
              A day’s color is the sky at the hour you last wrote in it. Gray means the hour isn’t
              known.
            </p>
          </section>
        )}
        <article ref={reader} className="calendar__page" aria-live="polite">
          {page ? (
            <Reader
              page={page}
              siblings={page.kind === "day" ? days : pagesOf(journal, page.kind)}
              onOpen={choose}
              onWrite={page.key === today ? onWrite : null}
            />
          ) : (
            <p className="calendar__empty">
              {journal.size === 0
                ? "Days you write will show up here."
                : "Nothing written this month."}
            </p>
          )}
        </article>
      </div>
    </main>
  );
}

function Day({
  day,
  page,
  isToday,
  isOpen,
  onOpen,
  onWrite,
}: {
  day: string | null;
  page: JournalPage | undefined;
  isToday: boolean;
  isOpen: boolean;
  onOpen: (page: JournalPage) => void;
  onWrite: () => void;
}) {
  if (!day) return <span className="calendar__day calendar__day--outside" />;
  const number = Number(day.slice(-2));
  if (!page && !isToday)
    return (
      <span className="calendar__day calendar__day--blank">
        <span className="calendar__number">{number}</span>
      </span>
    );
  const label = parseISO(day).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return (
    <button
      type="button"
      className="calendar__day"
      aria-label={isToday ? `Today, ${label}` : label}
      aria-pressed={page ? isOpen : undefined}
      onClick={() => (page ? onOpen(page) : onWrite())}
    >
      <span className="calendar__number" style={skyStyle(page?.hour ?? null)}>
        {number}
        {isToday && <span className="calendar__today">Today</span>}
      </span>
      <span className="calendar__excerpt">{page ? firstLine(page) : "Write"}</span>
    </button>
  );
}

function Results({
  journal,
  query,
  open,
  onOpen,
}: {
  journal: Journal;
  query: string;
  open: string | undefined;
  onOpen: (page: JournalPage) => void;
}) {
  const hits = searchJournal(journal, query);
  return (
    <section aria-label="Search results">
      <p className="calendar__count" role="status">
        {hits.length === 0
          ? `Nothing has “${query.trim()}” in it.`
          : `${hits.length} ${hits.length === 1 ? "page" : "pages"}, newest first`}
      </p>
      <ul className="calendar__hits">
        {hits.map(({ page, before, match, after }) => (
          <li key={page.key}>
            <button type="button" aria-pressed={page.key === open} onClick={() => onOpen(page)}>
              <strong>{pageTitle(page)}</strong>
              <span>
                {before}
                <mark>{match}</mark>
                {after}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Reader({
  page,
  siblings,
  onOpen,
  onWrite,
}: {
  page: JournalPage;
  siblings: JournalPage[];
  onOpen: (page: JournalPage) => void;
  onWrite: (() => void) | null;
}) {
  const at = siblings.indexOf(page);
  const earlier = siblings[at - 1] as JournalPage | undefined;
  const later = siblings[at + 1] as JournalPage | undefined;
  return (
    <>
      <header style={skyStyle(page.hour)}>
        <h2>{pageTitle(page)}</h2>
        {page.hour !== null && <p>Last written at {clock(page.hour)}</p>}
      </header>
      <div className="calendar__text">
        {page.sections.map(({ title, body }, i) => (
          <section key={i}>
            {title && <h3>{title}</h3>}
            {readingLines(body).map((line, j) => (
              <Line key={j} {...line} />
            ))}
          </section>
        ))}
        {onWrite && (
          <button type="button" className="calendar__write" onClick={onWrite}>
            Keep writing
          </button>
        )}
      </div>
      <nav aria-label="Other pages">
        <button type="button" disabled={!earlier} onClick={() => earlier && onOpen(earlier)}>
          Earlier
        </button>
        <button type="button" disabled={!later} onClick={() => later && onOpen(later)}>
          Later
        </button>
      </nav>
    </>
  );
}

function clock(hour: number): string {
  const minutes = Math.round(hour * 60);
  return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function Line({ kind, text, marker, done, indent }: ReturnType<typeof readingLines>[number]) {
  if (kind === "gap") return <div className="calendar__gap" />;
  if (kind === "heading") return <h4>{text}</h4>;
  if (kind === "text") return <p>{text}</p>;
  return (
    <p className="calendar__item" style={{ marginLeft: `${indent * 20}px` }}>
      {done === null ? (
        <span>{marker}</span>
      ) : (
        <span role="img" aria-label={done ? "Done" : "Not done"} data-done={done} />
      )}
      <span className={done ? "line-through" : undefined}>{text}</span>
    </p>
  );
}
