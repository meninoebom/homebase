# Homebase — project notes for Claude

This file collects project-specific instructions and hard-won gotchas. The user's global preferences live in `~/.claude/CLAUDE.md`; this file overlays homebase-specific concerns.

For the durable user-facing description and stack, see `README.md` (root). For the Vite+ CLI reference, see `homebase/AGENTS.md`.

## Development Workflow

Use judgment to plan appropriately for the task:
- Simple changes (copy tweak, single-file fix, port config): just implement directly.
- Larger changes: think through the approach before coding. A brief plan in the PR body or a scratch file is enough.
- Always create a feature branch off `origin/main`, commit with descriptive messages, and ship via PR. CI is required to pass before merge.

The branch protection on `main` requires the CI check to pass. Auto-merge is fine once CI is green; the deploy workflow rolls the change out to `homebase.you` automatically. (The old `meninoebom.github.io/homebase/` URL now 301s to the custom domain — with one nasty consequence for anyone who loaded it before the move; see `docs/solutions/stale-app-after-moving-to-a-custom-domain.md`.)

## Auto-merge

PRs in this repo use auto-merge. After creating a PR, run `gh pr merge --auto --squash`. GitHub will hold the merge until the required `check` status reports green, then squash + delete the branch automatically. No babysitting required.

## Code Quality

- `vp check` (or `pnpm check`) before committing — format + lint + typecheck.
- `pnpm test` runs the 100+ vitest suite. New components should land with a corresponding `*.test.tsx`.
- Don't commit broken code. If CI fails on format, run `vp check --fix` and re-push.

## Gotchas (hard-won)

### Dev server is on port 47823, not 5173

Pinned in `homebase/vite.config.ts` via `server.port` with `strictPort: true`. Picked to dodge the Vite default 5173 (which collides with other JS projects on the same machine) while staying under the macOS ephemeral range (49152+). If you change it, remember:

- The deploy workflow doesn't read this — production has no Vite server, just static GitHub Pages output.
- A service worker registered at a previous origin (e.g. `localhost:5173`) will *not* be evicted automatically. If a previous Homebase instance has poisoned an old port, clear it via DevTools → Application → Service Workers → Unregister.

### CodeMirror's `placeholder` is captured at mount time

`MarkdownEditor` (`homebase/src/components/MarkdownEditor.tsx`) builds its `EditorView` inside `useEffect(() => {...}, [])`. The `placeholder` prop is read once and baked into CodeMirror's internal state — subsequent prop changes are ignored.

PR #38 fixed a bug where this caused "How do you want to live? Begin anywhere." to stack twice on `/horizon/life-values`: the parent route flipped a `showInvitation` boolean to `true` after `row.loaded`, but the editor had already captured the old placeholder. The fix was to drop the placeholder prop on the horizon page entirely and let `HorizonInvitation` own the empty state.

If you ever need a reactive placeholder, the CodeMirror-idiomatic fix is a `Compartment` and a second `useEffect([placeholder])` that calls `view.dispatch({ effects: compartment.reconfigure(...) })`. Or remount the editor via React `key`.

### About is a dialog on `/`, not a route

`AboutModal` opens by itself on the first visit (localStorage flag `homebase.seenIntro`) and from the About link after that. There is no `/about` page, so *every React route* sits behind the folder picker.

### Public pages live in `public/`, not in the router

The pre-gate surface is now `homebase/public/welcome/index.html`: plain static HTML, no build step, no React, served at `/welcome`. `SetupGate` links to it from both the first-run screen and the unsupported-browser screen, so a stranger can read what Homebase is without granting filesystem access.

This is the pattern to copy for any future public page (privacy, FAQ). Doing it as a static file rather than a router route sidesteps the bug the old `isPublicRoute()` had: that check read `window.location.pathname` once, outside `RouterProvider`, so client-side nav never re-evaluated it and an in-app link could walk you past the gate. A file in `public/` cannot have that problem — it isn't part of the SPA at all.

**Two things will bite you when adding one:**

1. **Add it to `navigateFallbackDenylist`** in `homebase/vite.config.ts`. The service worker registers a navigation fallback bound to the app shell, so without the denylist entry your new static page gets shadowed by the gated SPA for anyone with the worker installed — and only for them, which makes it look intermittent.
2. **Meta tags don't inherit.** `homebase/index.html` and the welcome page each carry their own `og:`/`twitter:` block; `og:image` must be an absolute URL, since unfurlers don't resolve relative paths. The card itself is `homebase/public/og.png`, excluded from the precache in `vite.config.ts` because only crawlers ever fetch it.

### Nothing may load from, or connect to, another origin

The privacy claim is enforced three ways, and a change that needs an outside resource has to get past all of them on purpose: the production build injects a Content Security Policy (`CONTENT_SECURITY_POLICY` in `homebase/vite.config.ts`, build-only because the dev server needs an inline script), the static welcome page carries the same policy by hand, and `homebase/privacy.test.ts` fails if any shipped file names a host outside its link-only list. Fonts are self-hosted in `homebase/public/fonts/` for this reason. The policy forbids inline scripts, so a new script in `index.html` goes in a file (see `public/spa-restore.js`). After touching any of this, run `vp build && vp preview` and check the browser console: a policy violation only shows in a real build.

### A rotated `+` reads as `×`, not "collapse"

PR #77 fixed a toggle that rotated a `+` by 45° to mean "expanded". Shape beats intent: a rotated plus is an X, and X means delete. Brandon was afraid to click it. Swap glyphs (`+` and `−`) instead of rotating one, and check any rotated control for a shape that already means something else.

### Auto-merge eats subsequent pushes to the same branch

The auto-merge workflow (`gh pr merge --auto --squash`) is great for CI-gated merges, but it has one teeth-grinding interaction: once the merge fires, the source branch is deleted from origin. A subsequent `git push` from your local copy of the same branch name will succeed as `* [new branch]`, but it pushes an *orphaned* branch — the PR is closed, so nothing references the new commits. Your "small follow-up tweak" silently goes nowhere.

The fix when you catch it: branch off the latest `origin/main`, cherry-pick the orphaned commit, open a fresh PR. PR #77 followed this pattern. The lesson: after running `gh pr merge --auto`, treat that branch as frozen — if you have a follow-up, branch off main fresh rather than pushing more commits to the same name.

### The home page is a cut through a sphere, and up means today

`/` (`homebase/src/components/Strata.tsx`) puts today on the outside and life values at the core. An earlier sketch had it the other way up and read as today being buried: on a screen, lower means underneath. Keep that direction.

- **Color carries the time of day, and nothing else does.** `homebase/src/lib/daylight.ts` holds the whole palette. Trees, a house, a sun and stars were tried and taken out on purpose. The core is the one color that never changes.
- **Text color is computed, never chosen.** `textOn()` picks black or white for each layer, and `daylight.test.ts` checks 4.5:1 every ten minutes around the clock, including where the core glows through the goals layer. Components inside a layer inherit it because `.strata__panel` points the `--ink-*` and `--accent-*` tokens at `currentColor`; a hardcoded color in there will vanish at some hour.
- **`draw()` owns the moving attributes.** Travel changes about sixty attributes a frame, so it writes to the DOM through `data-part` lookups and React renders only the contents. Don't also set those attributes in JSX, or a render mid-travel will fight the animation.
- **A wheel gesture must outlive the travel it starts.** A trackpad sends events for about a second after the fingers lift. The gesture's state is in a ref because it was once local to the effect, which re-runs when the layer changes, so the tail of one flick counted as new flicks and ran from today to the core. Test scroll changes with a decaying run of events, not one event.
- **The layer is in the URL** (`/?at=week`), so Back climbs out and the editor returns you to your layer.

The installed app's title bar follows the top of the page through `useTitleBarColor`, which the shared page frames call. A new page that doesn't use one of them has to call it too, or the bar keeps the last page's color.

Writing surfaces (`/day` and `/horizon/$id`, both on `SheetPage`) are a white sheet with 18px body text, lying on their layer's color. The typeface is one token, `--font-sans` in `homebase/src/index.css`; use it instead of naming a font. It is Hanken Grotesk because its capital I has no crossbars: a journal is full of "I", and the previous face made every one of them stand out.

**Type has six sizes and three weights** (400 to read, 600 for names and controls, 700 for page titles only), the `--text-*` tokens at the top of `index.css` (`text-body`, `text-label` and so on in Tailwind). Don't write a px size; the curved labels in `Strata.tsx` are the one exception, because SVG text on a path is sized per frame. Before this there were twelve sizes, many one pixel apart, and three nearly identical bold weights, so nothing looked more important than anything else. Within one row or group, keep the size the same and separate things by weight and color. Italic is reserved for markdown the user typed.

### The calendar's colors come from file modified times

`/calendar` (`homebase/src/lib/journal.ts`) colors a day by the hour it was last written. Homebase does not save that hour, so it uses the file's modified time, and only when that falls on the file's own day or before 4am the next morning. A folder that was cloned, synced or copied carries the date of the copy, so those days stay gray. Don't loosen the check to get more color: a wrong hour is worse than none. The calendar reads the folder itself and stays out of the ritual and strategy stores, which are pinned to the current day and period.

### A moved or deleted folder still reports permission "granted"

When the picked folder is moved, renamed, or deleted, the remembered handle keeps `queryPermission() === "granted"`, and `getFileHandle(name)` throws `NotFoundError`, the same error as one missing file. The fs layer maps that to "no file yet", so every note rendered blank, which looks like lost writing. Only listing the directory tells the two apart. `SetupGate` now lists the folder once before rendering (`folderIsReachable` in `homebase/src/lib/fs.ts`) and shows a "can't find your folder" screen instead. Don't treat a per-file `NotFoundError` as proof the folder exists.

### One folder, one gate

Homebase used to keep two separate directory handles — log (`logDir`) and strategy (`strategyDir`) — gated by two near-identical permission screens (`SetupGate` and the now-deleted `StrategyPermissionGate`). First-time users perceived this as the picker asking twice for the same thing. PR #68 collapsed both into a single root handle (`homebaseRoot`) under one gate. Strategy and log files coexist in the same folder; filenames don't collide (strategy is horizon-prefixed, log is date-named).

There is a one-time IDB migration: `loadPersistedHandle()` in `lib/fs.ts` falls back to the legacy `logDir` key and promotes it to `homebaseRoot` on first read. Don't remove that fallback until enough time has passed that no installed PWA still has only the old key.

If you ever need a *second* directory for genuinely-separate data (e.g. exports), give it its own picker reachable from settings — don't reintroduce a second first-run gate.

### Parallel agents in separate worktrees still collide on a shared file

When fanning out multiple build agents in parallel (each in its own git worktree), worktree isolation protects you from *most* conflicts — but NOT when two agents edit the **same file**. PRs #102 (jargon gloss) and #104 (feedback modal) were built concurrently and both touched `homebase/src/routes/day.tsx`; the gloss branch's commit swept in the feedback branch's footer edit, leaving an `import { FeedbackLink, FeedbackModal } from "../components/FeedbackModal"` against a component that didn't exist on that branch. Local `pnpm test` had already run before the contamination landed, so only CI typecheck caught the dangling import. The repair was to strip the foreign edit from `day.tsx` and re-push.

The lesson for the next parallel run: **partition the fan-out by file ownership, not just by issue.** Before launching, list the files each issue will touch; if two issues touch the same file, build them sequentially (or have the second rebase on the first) rather than concurrently. Trust CI, not the local test run, as the contamination backstop — and after any parallel build, diff each PR for changes outside its declared scope before merging.

### A save must never trust that the file is what this tab last read

The save path lost text in four ways before 2026-12: headings typed in a section were parsed as structure and dropped, clearing a section did not persist, a tab left open overnight wrote yesterday's text into today's file, and any save overwrote whatever another tab or editor had written. All four came from the same two assumptions: that the app is the only writer, and that "now" at save time is the same day as "now" at load time.

The rules that came out of it are in `docs/save-architecture.md`. The short version: pin the date or period at load, re-read before every write, merge instead of overwrite, and never write without an edit. `homebase/src/store/ritual-disk.test.ts` runs the store against an in-memory folder; add a case there for any new way to lose text. jsdom has no File System Access API, so also drive save-path changes in real Chrome before merging (replacing `window.showDirectoryPicker` with `navigator.storage.getDirectory` gives a real handle without the OS picker).

### Tests run in America/Los_Angeles on purpose

`homebase/vitest.config.ts` pins `TZ`. CI runs in UTC, where confusing UTC with the local calendar is invisible; that is how the year and month horizons came to roll over hours early for everyone west of UTC. Build test dates with the local constructor (`new Date(2026, 11, 31, 23, 30)`) when the calendar day matters.

## After Completing Work

Before wrapping up a non-trivial PR, self-assess:
- What was the hardest decision or trickiest problem?
- Did anything surprise you or require a workaround?
- Would a future session benefit from knowing this?

If the answer is yes, add to this file's **Gotchas** section. The bar is "would a future engineer (or future you) lose time without this." Keep entries focused — one paragraph plus a code pointer.

### `pnpm install` at the repo root installs nothing

The app's `package.json` lives in `homebase/`, and the repo root is *not* a pnpm workspace (the `pnpm-workspace.yaml` is inside `homebase/`, holding the Vite+ catalog). So a plain `pnpm install` at the root exits 0 after doing no work, and the next command dies with `ERR_MODULE_NOT_FOUND` plus a quiet "Local package.json exists, but node_modules missing" warning below the stack trace.

Use `pnpm install:app` (a passthrough for `pnpm -C homebase install`). Every other root script already delegates with `-C homebase`, which is why they work once the app's deps exist.

Nothing needs to be installed globally, `vp` included: `vite-plus` is a devDependency and provides `node_modules/.bin/vp`, which is how the scripts resolve it.
