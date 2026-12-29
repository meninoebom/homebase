// One horizon's page inside its layer on the home page: what you wrote, read
// only, with a way into the editor.

import { useEffect } from "react";
import { CarryOverBanner } from "./CarryOverBanner";
import { HorizonInvitation } from "./HorizonInvitation";
import { HorizonLoadError } from "./HorizonLoadError";
import { SectionPreview } from "./SectionPreview";
import { LAYER_TITLE } from "./Strata";
import { PeriodKey, type Horizon } from "../lib/period-key";
import { useStrategyStore } from "../store/strategy";

interface Props {
  horizon: Horizon;
  active: boolean;
  onOpen: () => void;
}

export function HorizonPanel({ horizon, active, onOpen }: Props) {
  const row = useStrategyStore((s) => s.rows[horizon]);
  const expandRow = useStrategyStore((s) => s.expandRow);
  const clearCarryOver = useStrategyStore((s) => s.clearCarryOver);
  const flush = useStrategyStore((s) => s.flush);

  useEffect(() => {
    if (active && !row.loaded && !row.loadError) void expandRow(horizon);
  }, [active, horizon, row.loaded, row.loadError, expandRow]);

  const period = PeriodKey.current(horizon);

  return (
    <>
      <h2 tabIndex={-1}>{LAYER_TITLE[horizon]}</h2>
      {period && <p className="strata__period">{PeriodKey.format(horizon, period)}</p>}
      <div className="strata__body" data-scroll>
        <div>
          {row.carryOver && (
            <CarryOverBanner
              horizon={horizon}
              sourcePeriod={row.carryOver.sourcePeriod}
              onClear={() => {
                clearCarryOver(horizon);
                void flush(horizon).catch(() => {});
              }}
            />
          )}
          {row.loadError ? (
            <HorizonLoadError onRetry={() => void expandRow(horizon)} />
          ) : row.content.trim() === "" ? (
            row.loaded && (
              <>
                <HorizonInvitation horizon={horizon} />
                <button type="button" className="strata__begin" onClick={onOpen}>
                  Begin
                </button>
              </>
            )
          ) : (
            <SectionPreview horizon={horizon} content={row.content} onOpen={onOpen} />
          )}
        </div>
      </div>
    </>
  );
}
