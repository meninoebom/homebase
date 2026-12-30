// A one-time line on the home page, shown once there are values and goals worth
// handing to an AI. Dismissing it or visiting "Use with AI" retires it for good.

import { useState } from "react";

const SEEN_AI_NOTE_KEY = "homebase.seenAiNote";

function hasSeenAiNote(): boolean {
  try {
    return localStorage.getItem(SEEN_AI_NOTE_KEY) !== null;
  } catch {
    return true;
  }
}

export function rememberAiNote(): void {
  try {
    localStorage.setItem(SEEN_AI_NOTE_KEY, "1");
  } catch {
    // Storage disabled: hasSeenAiNote() already keeps the note hidden.
  }
}

export function AiNote({ onOpen }: { onOpen: () => void }) {
  const [hidden, setHidden] = useState(hasSeenAiNote);
  if (hidden) return null;

  return (
    <p className="strata__note">
      Your AI can start from your values and goals.
      <button type="button" onClick={onOpen}>
        Set it up
      </button>
      <button
        type="button"
        onClick={() => {
          rememberAiNote();
          setHidden(true);
        }}
      >
        Dismiss
      </button>
    </p>
  );
}
