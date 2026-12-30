// Inline banner on the settings (Customize) page, shown when a config change
// failed to write to disk (ritual store `configWriteError`). The edit is kept
// in memory so the user doesn't lose their work, but it isn't persisted — this
// banner makes that explicit instead of letting the change look saved (#89).
// Clears on its own once the next edit writes successfully.

export function ConfigWriteErrorBanner() {
  return (
    <div role="alert" className="card card--problem">
      <p>
        Your last change couldn’t be saved to your folder. It’s shown here but not written to disk.
        Your folder may be disconnected. Reconnect it under <strong>Your folder</strong>, then edit
        again to retry.
      </p>
    </div>
  );
}
