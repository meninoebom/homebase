---
name: homebase-context
description: Read the user's life values, life goals, and current year, month and week intentions from their Homebase folder, as background for other work. Use when a good answer depends on who the user is or what they are working toward (planning, choosing between options, personal advice, recommendations, writing about themselves) or when they mention their values, goals or Homebase. Not for routine coding, and not for reflecting on their journal.
---

# Homebase context

[Homebase](https://github.com/meninoebom/homebase) is where the user writes
down what they value and what they are aiming for, as plain markdown. This skill
lets you use that as background while you work on something else.

**Folder:** `~/Homebase`

Whoever installs this skill edits that line if their folder is elsewhere. If the
folder isn't there, ask the user for the path. Don't search their disk for it.

## What to read

Read only the files the task needs, and never more than these five by default:

| File | What it holds |
|---|---|
| `values.md` | Core life values |
| `life-goals.md` | Long-horizon goals |
| `year-YYYY.md` | This year's intentions |
| `month-YYYY-MM.md` | This month's intentions |
| `week-YYYY-Www.md` | This week's intentions |

Get the current names from the system clock, not from memory:

```bash
date "+year-%Y.md month-%Y-%m.md week-%G-W%V.md"
```

Weeks are ISO weeks, so around New Year the week's year can differ from the
calendar year. January 1, 2027 falls in `week-2026-W53.md`.

If a current file is missing or empty, the user hasn't written that period yet.
List the file names, read the most recent earlier file of the same kind, and
tell them in a few words which period it came from. The older it is, the less
weight it gets. If there is none, go on without it.

## Daily files: only when the user asks

`YYYY-MM-DD.md` files are the user's private daily journal. You are able to read
them, and you may do so on the user's behalf when they ask, for example "look at
my last week too". Then read only the days they asked for.

Otherwise don't open them, and don't run a search across the folder that would
print their contents. If you think a daily entry would help, ask first.

## How to use it

- Treat it as background. Let it shape your answer; don't recite it back.
- Name the file when something in it changed your recommendation.
- What the user says now outranks what a file says. If they conflict, say so.
- Never write to this folder.
- Don't copy what you read into other files, commits, tickets, messages or
  web searches unless the user asks.
