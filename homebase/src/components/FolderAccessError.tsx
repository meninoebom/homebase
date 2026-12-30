// FolderAccessError — full-page recovery screen shown when Homebase can't reach
// the workspace folder at all (a real fs error reading/writing the config:
// revoked permission, folder moved or deleted). Distinct from
// ConfigRecoveryScreen (the config file's contents are bad → Reset) because the
// recovery here is to RECONNECT the folder, not rewrite the config. Rendered by
// /day on accessError, so loadToday can't hang the page silently (#85).

export function FolderAccessError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="trouble">
      <h1>Homebase can’t reach your folder</h1>
      <p>
        Your homebase folder may have been moved, deleted, or had its permission revoked. Your
        writing is safe on disk — Homebase just can’t read or write it right now. Reconnect the
        folder from <strong>Customize → Your folder</strong>, then try again.
      </p>
      <button type="button" onClick={onRetry} className="action">
        Try again
      </button>
    </main>
  );
}
