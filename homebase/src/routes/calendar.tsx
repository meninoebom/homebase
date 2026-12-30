// "/calendar": looking back. The month and the open page are in the URL, so a
// reload keeps your place. Moving around replaces the history entry: Back
// always leaves the calendar instead of replaying every day you read.

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Calendar } from "../components/Calendar";
import { FolderAccessError } from "../components/FolderAccessError";
import { useNow } from "../hooks/useNow";
import { readConfig } from "../lib/config";
import { readTopLevelFiles } from "../lib/fs";
import { buildJournal, isJournalFile, kindOf, monthRows, type Journal } from "../lib/journal";
import { localDateISO } from "../lib/log";

interface Search {
  month?: string;
  open?: string;
}

export const Route = createFileRoute("/calendar")({
  validateSearch: ({ month, open }: Record<string, unknown>): Search => ({
    ...(typeof month === "string" && kindOf(month) === "month" ? { month } : {}),
    ...(typeof open === "string" && kindOf(open) ? { open } : {}),
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const { month, open } = Route.useSearch();
  const navigate = useNavigate();
  const now = useNow();
  const [journal, setJournal] = useState<Journal | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [config, files] = await Promise.all([readConfig(), readTopLevelFiles(isJournalFile)]);
      setJournal(buildJournal(files, config.kind === "ok" ? config.config.slots : []));
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (failed) return <FolderAccessError onRetry={() => void load()} />;
  if (!journal) return null;

  const go = (search: Search) => void navigate({ to: "/calendar", search, replace: true });
  const shown = month ?? localDateISO(now).slice(0, 7);

  return (
    <Calendar
      journal={journal}
      now={now}
      month={shown}
      open={open ?? null}
      onMonth={(next) => go({ month: next })}
      onOpen={(page) => {
        const inView = monthRows(shown).some((row) => row.key === page.key);
        go({ month: inView ? shown : page.starts.slice(0, 7), open: page.key });
      }}
      onHome={() => navigate({ to: "/" })}
      onWrite={() => navigate({ to: "/day" })}
    />
  );
}
