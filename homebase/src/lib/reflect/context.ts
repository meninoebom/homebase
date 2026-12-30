// The writer's values, goals and current plans as one block of text, for chat
// tools that can't read the folder. Same files and same fallback as
// skill/homebase-context/SKILL.md. Daily entries are never included.

import { listTopLevelFiles, readFile } from "../fs";
import { PeriodKey, type Horizon } from "../period-key";
import type { CorpusFile } from "./digest";

const PERSISTENT = [
  { name: "values.md", heading: "My life values" },
  { name: "life-goals.md", heading: "My life goals" },
];

const PERIODS: { horizon: Horizon; pattern: RegExp }[] = [
  { horizon: "year", pattern: /^year-(\d{4})\.md$/ },
  { horizon: "month", pattern: /^month-(\d{4}-\d{2})\.md$/ },
  { horizon: "week", pattern: /^week-(\d{4}-W\d{2})\.md$/ },
];

const INTRO =
  "This is background from my Homebase, where I write down what matters to me and what I'm working toward. Use it to shape your help with what I ask next. You don't need to summarize it back to me.";

function isContextFile(name: string): boolean {
  return (
    PERSISTENT.some((file) => file.name === name) ||
    PERIODS.some(({ pattern }) => pattern.test(name))
  );
}

/** Null when none of the files has any writing in it. */
export function buildContext(files: CorpusFile[], now: Date): string | null {
  const written = files.filter((file) => file.text.trim());
  const sections: string[] = [];

  for (const { name, heading } of PERSISTENT) {
    const file = written.find((f) => f.name === name);
    if (file) sections.push(`## ${heading}\n\n${file.text.trim()}`);
  }

  for (const { horizon, pattern } of PERIODS) {
    const current = PeriodKey.current(horizon, now)!;
    const latest = written
      .flatMap((file) => {
        const key = pattern.exec(file.name)?.[1];
        return key && key <= current ? [{ key, text: file.text.trim() }] : [];
      })
      .sort((a, b) => b.key.localeCompare(a.key))[0];
    if (!latest) continue;
    const label = PeriodKey.format(horizon, latest.key);
    const heading =
      latest.key === current
        ? `This ${horizon} (${label})`
        : `The last ${horizon} I wrote about (${label})`;
    sections.push(`## ${heading}\n\n${latest.text}`);
  }

  if (sections.length === 0) return null;
  return `${["# What matters to me", INTRO, ...sections].join("\n\n")}\n`;
}

export async function gatherContext(): Promise<string | null> {
  const names = (await listTopLevelFiles()).filter(isContextFile);
  const files = await Promise.all(
    names.map(async (name) => ({ name, text: await readFile(name) })),
  );
  return buildContext(files, new Date());
}
