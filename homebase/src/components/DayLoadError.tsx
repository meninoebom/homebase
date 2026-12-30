// DayLoadError — full-page recovery screen shown when today's day file failed
// to load with a real error (not a missing day, which reads as an empty day).
// Rendered by /day instead of the writing editors, mirroring how a config
// failure renders ConfigRecoveryScreen — so the user can't type into a
// blank-looking day and overwrite content that's merely unreadable (#83).

export function DayLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="trouble">
      <h1>Today’s writing couldn’t be opened</h1>
      <p>
        Homebase couldn’t read today’s file. Its content may still be on disk — don’t write here
        until it loads, or you could overwrite it. Check that your folder is still connected
        (Customize → Your folder), then try again.
      </p>
      <button type="button" onClick={onRetry} className="action">
        Try again
      </button>
    </main>
  );
}
