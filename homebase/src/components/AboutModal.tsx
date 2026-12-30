// What Homebase is, for a first visit. Opens by itself once, then from "About".

import { useEffect, useRef } from "react";

const SEEN_INTRO_KEY = "homebase.seenIntro";

export function isFirstVisit(): boolean {
  try {
    return !localStorage.getItem(SEEN_INTRO_KEY);
  } catch {
    return false;
  }
}

export function rememberVisit(): void {
  try {
    localStorage.setItem(SEEN_INTRO_KEY, "1");
  } catch {
    // Storage disabled: the intro opens on each visit, which is harmless.
  }
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  const start = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    start.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="about" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="about__sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="about-title">A journal structured by time</h2>
        <p>
          Today is on the outside. Inside it are your week, your month and your year, then your
          goals, with your values at the center. Click a layer or scroll to move between them.
        </p>
        <p>
          Everything you write is a markdown file in a folder you chose. There is no server and no
          account, and you can open your journal in any editor.
        </p>
        <p>
          Because the words are yours, you can point an AI you trust at the folder and ask it what
          you keep circling back to. “Use with AI” shows you how.
        </p>
        <button ref={start} type="button" onClick={onClose}>
          Look around
        </button>
      </div>
    </div>
  );
}
