// Shown while a horizon still holds the previous period's text. The parent
// mounts it only when state.carryOver is set; the first edit clears that and
// unmounts it.

import { PeriodKey, type Horizon } from "../lib/period-key";

interface Props {
  horizon: Horizon;
  sourcePeriod: string;
  onClear: () => void;
}

export function CarryOverBanner({ horizon, sourcePeriod, onClear }: Props) {
  const sourceLabel = PeriodKey.format(horizon, sourcePeriod);
  return (
    <div
      className="carry-over-banner relative mb-3 max-w-[62ch] pb-3"
      title="Carry over: content brought forward from a past period so you can pick up where you left off."
      style={{ borderBottom: "1px dotted var(--hairline-2, #D9D2C0)" }}
    >
      <p
        className="font-sans text-[16px] leading-[1.55]"
        style={{ color: "var(--ink-muted, #7A7268)" }}
      >
        Carried from <strong>{sourceLabel}</strong>. Edit it for this {horizon}, or{" "}
        <button
          type="button"
          onClick={onClear}
          className="carry-over-clear cursor-pointer border-b border-dotted bg-transparent p-0 align-baseline"
          style={{
            color: "var(--terracotta, #B8472D)",
            borderColor: "var(--terracotta, #B8472D)",
            font: "inherit",
          }}
        >
          start blank
        </button>
        .
      </p>
    </div>
  );
}
