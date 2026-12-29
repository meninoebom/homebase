// Keeps what is on screen and what is on disk from drifting apart while the
// app sits open, which for an installed app can be days.
//
//   - Leaving (tab hidden, window closing): write anything unsaved now
//     rather than waiting out the autosave debounce.
//   - Coming back (tab visible, window focused) and once a minute: pick up
//     changes made elsewhere, and roll over to the new day or period.
//
// Mounted once, in the root route.

import { useEffect } from "react";
import { useRitualStore } from "../store/ritual";
import { useStrategyStore } from "../store/strategy";

const SYNC_INTERVAL_MS = 60_000;

export function useKeepInSync(): void {
  useEffect(() => {
    const flush = () => {
      void useRitualStore.getState().saveNow();
      void useStrategyStore.getState().flushAll();
    };
    const sync = () => {
      void useRitualStore.getState().sync();
      void useStrategyStore.getState().sync();
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? flush() : sync());

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("focus", sync);
    const timer = setInterval(sync, SYNC_INTERVAL_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("focus", sync);
      clearInterval(timer);
    };
  }, []);
}
