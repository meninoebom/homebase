import { defineConfig, type Plugin } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { VitePWA } from "vite-plugin-pwa";

// Path the app is served under in production. The deploy workflow
// (.github/workflows/deploy.yml) sets BASE_PATH=/homebase/ before
// running `vp build`, so dev mode keeps "/" and production gets the
// GitHub Pages subpath. Change to "/" in the deploy workflow if/when
// a custom domain at the root is added.
//
// Dev server runs on port 47823 (set in `server.port` below) to avoid
// colliding with other Vite projects on the default 5173.
//
// Static-config form (not the `defineConfig(() => ({...}))` function
// form) because vp's tool-config loader inspects the default export
// statically; a function would hide the `fmt` field below.
const BASE_PATH = process.env.BASE_PATH || "/";

// The promise "nothing you write leaves your machine" as something the
// browser enforces: with this policy the page cannot load from, or send to,
// any origin but its own. Added at build time only, because the dev server's
// hot-reload preamble is an inline script. The static welcome page carries
// the same policy by hand; privacy.test.ts keeps the two in step.
// style-src allows inline styles because React style attributes and
// CodeMirror's injected <style> elements need it; styles cannot exfiltrate
// under connect-src/img-src/font-src 'self'.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

function contentSecurityPolicy(): Plugin {
  return {
    name: "homebase-csp",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
        injectTo: "head-prepend",
      },
    ],
  };
}

// https://viteplus.dev/config
export default defineConfig({
  base: BASE_PATH,
  server: {
    // Picked to dodge the conventional Vite default of 5173 (which collides
    // with other JS projects running locally) while staying below the
    // ephemeral port range (49152+) macOS uses for outbound sockets.
    port: 47823,
    strictPort: true,
    // setup-message.ts imports the skill from the repo's skill/ folder, one
    // level above this app, which the dev server refuses to read by default.
    fs: { allow: [".."] },
  },
  plugins: [
    // Order matters: TanStack Router plugin must run before the React plugin so
    // the generated routeTree.gen.ts exists before React compiles imports.
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: "./src/routes",
      generatedRouteTree: "./src/routeTree.gen.ts",
      // Colocated *.test.tsx files next to route modules aren't routes; without
      // this the plugin warns "does not export a Route" on every build/check.
      routeFileIgnorePattern: "\\.test\\.",
    }),
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
    // PWA: Workbox-backed service worker + Web App Manifest. Lets the app
    // install as a standalone desktop window in Chromium browsers, and
    // caches the app shell so a cold reload (or offline open) is instant.
    VitePWA({
      registerType: "autoUpdate",
      // The PNGs in public/ are rendered from icon.svg by hand, with
      // rsvg-convert. The maskable one drops the rounded corners (rx), because
      // the operating system cuts its own shape.
      includeAssets: ["icon.svg", "favicon.ico"],
      manifest: {
        name: "Homebase",
        short_name: "Homebase",
        description: "A journal structured by time. Plain markdown, in a folder you own.",
        // Match the base so the installed PWA opens to the app, not to
        // meninoebom.github.io's root (which is the user page).
        start_url: BASE_PATH,
        scope: BASE_PATH,
        display: "standalone",
        background_color: "#90c0d5",
        // Only until the page loads; useTitleBarColor takes over from there.
        theme_color: "#90c0d5",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Don't precache the SPA-fallback 404.html — it's a client-side
        // redirect shim (see #30), not a real page. The service worker
        // would otherwise intercept it on offline navigations.
        // og.png is a 1200x630 card only ever fetched by link unfurlers, so
        // precaching it would cost every user bandwidth no user benefits from.
        globIgnores: ["**/404.html", "**/og.png"],
        // woff2 added to the defaults so the self-hosted font is there offline.
        globPatterns: ["**/*.{js,css,html,woff2}"],
        // /welcome is a static marketing page, not an app route. Without this
        // denylist the app-shell navigation fallback would intercept it and
        // render the gated SPA instead — i.e. the one page a stranger is
        // supposed to be able to read would show them the folder picker.
        navigateFallbackDenylist: [/^\/welcome/],
      },
    }),
  ],

  // oxfmt (bundled with Vite+) skips the generated route tree since it
  // regenerates every build — formatting it would loop.
  fmt: {
    ignorePatterns: ["**/*.gen.ts", "dist/**", "pnpm-lock.yaml"],
  },
});
