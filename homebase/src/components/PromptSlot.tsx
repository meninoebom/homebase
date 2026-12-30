// Generic prompt slot — title + optional hints + writing field.
//
// Replaces the bespoke Dreams, Inner Weather, Morning Practices,
// Creative Projects, and Orient slots. Driven entirely by config: a
// PromptSlotConfig with optional title, required prompt, optional
// hints array. Renders identically to the prior bespoke components
// when given the matching config.

import { RitualEditor } from "./RitualEditor";
import type { PromptSlotConfig } from "../lib/config";

interface PromptSlotProps {
  config: PromptSlotConfig;
  initialDraft: string;
  onDraft: (body: string) => void;
  autoFocus?: boolean;
}

export function PromptSlot({ config, initialDraft, onDraft, autoFocus }: PromptSlotProps) {
  return (
    <div>
      {config.hints && config.hints.length > 0 && (
        <p
          className="mb-2"
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: "15px",
            fontWeight: 500,
            color: "#6B7280",
            margin: "0 0 8px",
          }}
        >
          {config.hints.join(" · ")}
        </p>
      )}
      <RitualEditor
        label={config.title || config.prompt}
        initialContent={initialDraft}
        onChange={onDraft}
        placeholderText={config.prompt}
        autoFocus={autoFocus}
      />
    </div>
  );
}
