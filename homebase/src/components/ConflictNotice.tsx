interface ConflictNoticeProps {
  /** Name of the file, inside the Homebase folder, holding the other version. */
  file: string;
  onDismiss: () => void;
}

/**
 * Shown after a save found that the same text was also changed somewhere
 * else. Nothing was lost: what is on screen was saved, and the other version
 * was set aside in its own file.
 */
export function ConflictNotice({ file, onDismiss }: ConflictNoticeProps) {
  return (
    <div
      role="status"
      className="mb-4 flex items-start justify-between gap-4 rounded border border-[#E8D5A8] bg-[#FDF8EA] px-4 py-3 font-sans text-[14px] leading-relaxed text-[#5B4A1E]"
    >
      <p className="m-0">
        This was also changed somewhere else: another tab, another app, or a synced device. What you
        see here was saved. The other version is in{" "}
        <code className="font-mono text-[13px]">{file}</code> in your Homebase folder, so nothing
        was lost.
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 cursor-pointer border-0 bg-transparent p-0 font-sans text-[13px] font-semibold text-[#5B4A1E] underline"
      >
        Got it
      </button>
    </div>
  );
}
