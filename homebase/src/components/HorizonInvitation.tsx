// Empty state above the editor for a horizon with no content and nothing to
// carry over. The parent stops rendering it on the first keystroke.

import type { Horizon } from "../lib/period-key";

interface Props {
  horizon: Horizon;
}

const PERIOD_NOUN: Record<"year" | "month" | "week", string> = {
  year: "year",
  month: "month",
  week: "week",
};

export function HorizonInvitation({ horizon }: Props) {
  if (horizon === "life-values") {
    return <Block>How do you want to live? Begin anywhere.</Block>;
  }
  if (horizon === "life-goals") {
    return <Block>What are you aiming at? List the things that pull you forward.</Block>;
  }
  // Time-bound (year, month, week) with no carry-over candidate.
  const noun = PERIOD_NOUN[horizon];
  return (
    <Block>
      No previous {noun} to carry from. Write what this {noun} is for, in a paragraph or a few
      bullets, or come back later. Press <Key>⌘</Key>
      <Key>↩</Key> to save.
    </Block>
  );
}

function Block({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="horizon-invitation mb-3 max-w-[62ch] font-sans text-[18px] leading-[1.5]"
      style={{ color: "var(--ink-3)" }}
    >
      {children}
    </p>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="mx-[3px] inline-block px-[7px] py-[2px] font-sans text-[13px] uppercase tracking-[0.1em]"
      style={{
        color: "var(--ink-3)",
        border: "1px solid var(--hairline-2, #D9D2C0)",
        borderRadius: "3px",
      }}
    >
      {children}
    </span>
  );
}
