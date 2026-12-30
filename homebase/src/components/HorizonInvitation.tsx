// Empty state for a horizon with no content and nothing to carry over: a
// question to answer, why the page is worth filling, and one example. On the
// editor, the parent stops rendering it on the first keystroke.

import type { Horizon } from "../lib/period-key";

interface Invitation {
  question: string;
  why: string;
  example: string;
}

const INVITATIONS: Record<Horizon, Invitation> = {
  week: {
    question: "What matters most this week?",
    why: "A line or two is enough. Next week opens with what you write here, to keep or change.",
    example: "Rest is the work this week. Long walk, no phone.",
  },
  month: {
    question: "What would make this a good month?",
    why: "It gives your weeks something to aim at. Next month opens with what you write here.",
    example: "Fewer evenings out. Clear the workbench and finish the letter to Dad.",
  },
  year: {
    question: "What is this year about?",
    why: "One sentence can steer twelve months. Next year opens with what you write here.",
    example: "The year of finishing. Fewer starts, more endings.",
  },
  "life-goals": {
    question: "What do you want to be really good at?",
    why: "List a few things worth years of your time. This page stays until you change it.",
    example: "Play piano well enough to accompany friends.",
  },
  "life-values": {
    question: "How do you want to live?",
    why: "Write what you’ll always stand for. This page stays until you change it.",
    example: "Pay attention. Tell the truth early, while it is still small.",
  },
};

export function HorizonInvitation({ horizon }: { horizon: Horizon }) {
  const { question, why, example } = INVITATIONS[horizon];
  return (
    <div className="invitation">
      <p className="invitation__question">{question}</p>
      <p>{why}</p>
      <p>
        <strong>For example:</strong> “{example}”
      </p>
    </div>
  );
}
