// "/": the home page. The layer you are on lives in the URL (?at=week), so the
// browser's Back button climbs out and the editor can return you to your layer.

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { AboutModal, isFirstVisit, rememberVisit } from "../components/AboutModal";
import { AiNote } from "../components/AiNote";
import { FeedbackLink, FeedbackModal } from "../components/FeedbackModal";
import { HorizonPanel } from "../components/HorizonPanel";
import { InstallLink } from "../components/InstallLink";
import { Strata } from "../components/Strata";
import { TodayPanel } from "../components/TodayPanel";
import { useNow } from "../hooks/useNow";
import { extractCollapsedPreview } from "../lib/markdown-preview";
import type { Horizon } from "../lib/period-key";
import { LAYERS, type LayerId } from "../lib/strata";
import { useRitualStore } from "../store/ritual";
import { useStrategyStore } from "../store/strategy";

const HORIZONS = LAYERS.filter((id): id is Horizon => id !== "day");

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { at?: Horizon } => {
    const at = HORIZONS.find((id) => id === search.at);
    return at ? { at } : {};
  },
  component: Home,
});

function Home() {
  const { at = "day" } = Route.useSearch();
  const navigate = useNavigate();
  const now = useNow();
  const [aboutOpen, setAboutOpen] = useState(isFirstVisit);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const rows = useStrategyStore((s) => s.rows);
  const prefetchRow = useStrategyStore((s) => s.prefetchRow);
  const loadToday = useRitualStore((s) => s.loadToday);

  useEffect(() => {
    rememberVisit();
    for (const horizon of HORIZONS) void prefetchRow(horizon);
    void loadToday();
  }, [prefetchRow, loadToday]);

  const travel = useCallback(
    (to: LayerId) => void navigate({ to: "/", search: to === "day" ? {} : { at: to } }),
    [navigate],
  );

  const hasDirection = Boolean(
    rows["life-values"].content.trim() && rows["life-goals"].content.trim(),
  );

  const previews = Object.fromEntries(
    HORIZONS.map((id) => [
      id,
      rows[id].loadError ? "Couldn’t be opened" : extractCollapsedPreview(rows[id].content),
    ]),
  );

  return (
    <div className="strategy-scope">
      <Strata
        at={at}
        now={now}
        previews={previews}
        onTravel={travel}
        header={
          <>
            <div className="strata__links">
              <button type="button" onClick={() => navigate({ to: "/calendar" })}>
                Look back
              </button>
              <button type="button" onClick={() => setAboutOpen(true)}>
                About
              </button>
              <button type="button" onClick={() => navigate({ to: "/settings" })}>
                Customize
              </button>
              <button type="button" onClick={() => navigate({ to: "/integrations" })}>
                Use with AI
              </button>
              <FeedbackLink variant="strategic" onOpen={() => setFeedbackOpen(true)} />
              <InstallLink />
            </div>
            {at === "day" && hasDirection && (
              <AiNote onOpen={() => navigate({ to: "/integrations" })} />
            )}
          </>
        }
        renderPanel={(id) =>
          id === "day" ? (
            <TodayPanel
              now={now}
              onOpen={(section) => navigate({ to: "/day", search: { section } })}
            />
          ) : (
            <HorizonPanel
              horizon={id}
              active={at === id}
              onOpen={() => navigate({ to: "/horizon/$id", params: { id } })}
            />
          )
        }
      />
      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
