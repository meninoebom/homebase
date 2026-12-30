/// <reference types="vite-plus/test" />
import { defineConfig } from "vite-plus";
import react from "@vitejs/plugin-react";

// Vitest-only config. Kept separate from vite.config.ts so the TanStack Router
// plugin and Tailwind plugin don't run during unit tests — tests should be
// fast, isolated, and not depend on the generated route tree.
// Pinned so date logic is tested the same way on a laptop and in CI (which
// runs in UTC, where a UTC-vs-local-calendar mix-up is invisible).
process.env.TZ = "America/Los_Angeles";

export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: [".."] } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}", "*.test.ts"],
  },
});
