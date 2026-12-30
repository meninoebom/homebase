// FeedbackModal — a reusable feedback link + dismissable modal.
//
// The modal body is a mailto: link built from a single build-time constant
// (FEEDBACK_EMAIL). To swap to a hosted form in the future, update the
// constant and the modal body — nothing else changes.
//
// A11y:
//   - role="dialog" + aria-modal="true" on the dialog panel.
//   - Esc closes via keydown listener on document.
//   - Backdrop click closes; click on the panel itself does not.
//   - Focus moves to the close button on open.

import { useEffect, useRef } from "react";

export const FEEDBACK_EMAIL = "afrobot@gmail.com";

const MAILTO_HREF = `mailto:${FEEDBACK_EMAIL}?subject=Homebase%20feedback`;

// ─── FeedbackLink ────────────────────────────────────────────────────────────

export function FeedbackLink({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen}>
      Feedback
    </button>
  );
}

// ─── FeedbackModal ───────────────────────────────────────────────────────────

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus();
  }, [isOpen]);

  // Close on Escape.
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div data-testid="feedback-backdrop" onClick={onClose} className="about">
      {/* Clicks inside the panel must not reach the backdrop and close it. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="about__sheet"
      >
        <h2 id="feedback-modal-title">Send feedback</h2>
        <p>
          Found a bug or have an idea? Send an email. It goes straight to the person building this.
        </p>
        {/* The address stays in the mailto but isn't printed: a personal inbox
            shown on a public page invites scrapers. */}
        <div className="room__actions">
          <a href={MAILTO_HREF} className="action">
            Write an email
          </a>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="action action--quiet"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
