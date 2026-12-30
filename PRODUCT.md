# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, both first-class:

- **People fluent in markdown** who already keep their thinking in plain text and want to own the folder. Brandon is one of them.
- **People who don't know markdown yet** and want a reflective writing practice.

Markdown has become a lingua franca in the age of AI. Homebase uses it, stays simple enough for someone who has never heard of it, and still appeals to someone who has. When the two needs collide, do not settle it by dropping one audience.

Their shared job: write regularly, at long horizons and today, and have each entry sit inside the context of the one above it.

## Product Purpose

Homebase is a personal writing tool. Its home page holds six horizons (life values, life goals, this year, this month, this week, today). Its daily page holds a configurable set of writing sections. Everything is saved as plain markdown in a folder the person chooses.

It exists so that a person never starts from a blank page and always keeps their own writing, with or without Homebase.

## Positioning

**Lead claim: a journal structured by time.** From your values down to today, each level gives context to the one below, and a new period opens with the last one's entry to refine. Other surfaces lead with this.

Two claims support it and do not replace it:

- **A folder you own.** Plain markdown on your disk, no account, no server. Other tools also claim this, so it is proof rather than the headline.
- **It can talk back.** You can point an AI you trust at the folder and ask about your own writing, or let it read your values and goals as background for other work. Homebase has no built-in AI, so copy must not imply that it does.

## Operating Context

- Runs in a desktop Chromium browser (Chrome, Edge, Brave, Arc), as a tab or an installed app. The app shell works offline after first load.
- On first launch the person picks a folder. The app's screens sit behind that step. The public page at `/welcome` can be read before it.
- Files are named by date or horizon: `2026-07-27.md`, `values.md`, `life-goals.md`, `year-2026.md`, `week-2026-W30.md`. People also open, edit, search and version them outside Homebase, so the app is never the only writer.
- Customization is saved to `homebase.config.json` in the same folder and can be edited by hand.
- Use with AI (`/integrations`) copies one of four things to the clipboard: a message that installs the `homebase-context` skill, the person's current values, goals and plans as text, a reflection primer, or a 30-day digest. The person decides where it goes.

## Capabilities and Constraints

- **Writing a real folder needs the File System Access API.** It rules out Firefox, Safari and mobile browsers today.
- **No page loads from or connects to another origin.** A Content Security Policy and `homebase/privacy.test.ts` enforce this. Fonts, images and scripts must ship with the app.
- **No accounts, telemetry, or Homebase-run backend.** It is a static site.
- **Two section kinds.** A prompt section starts blank each day. A workspace section keeps a whiteboard across days above a daily writing field.
- **Terminology:** the interface says "section". "Slot" is the code's word and stays out of the interface.
- **Not a general note-taking app, habit tracker, or plugin platform.**

### Open decisions

- **AI inside Homebase.** None ships today. Whether a future feature may send entries to a hosted model, even with the person's own key, is undecided. `ROADMAP.md` allows it; `docs/idea-reflection-slots.md` prefers on-device only.
- **Self-hosted storage.** Local files are the default. Brandon likes the idea of people optionally hosting their own storage, such as a Postgres or hosted SQLite database they run. It is not designed or committed. It would need a deliberate change to the no-other-origin rule and to the sync-server non-goal in `ROADMAP.md`. Homebase hosting people's data is not planned.

## Brand Commitments

- Name: Homebase. Domain: homebase.you.
- Open source under the MIT license.

## Evidence on Hand

- The live app at https://homebase.you and the landing page at `homebase/public/welcome/index.html`.
- Starter practices: Morning ritual, Evening shutdown, Five minutes, Plain page.
- The privacy claim can be checked in the public source and its Content Security Policy.
- No testimonials, user counts, press or case studies are on hand. Do not invent them.

## Product Principles

1. **Every entry has a context.** Prefer carrying something forward over presenting an empty page.
2. **The folder is the product's promise.** Everything written must remain readable and useful without Homebase.
3. **Markdown is there for those who want it and never required knowledge.** Someone new to it should be able to write without learning it.
4. **Local is the default.** Anything that leaves the machine is the person's explicit choice.
5. **Claim only what ships.** Describe planned features as planned.
