// The day file format, and the merge that decides what a save writes.
//
// A day file is plain markdown:
//
//   # Monday, December 28, 2026
//
//   ## dreams
//
//   whatever the user wrote, which may itself contain headings
//
//   ## today
//
//   ...
//
// Only a line that is exactly `## <slot id>` starts a section, and slot ids
// are lowercase letters, digits and hyphens (config.ts ID_PATTERN). Every
// other line, including the user's own `#` and `##` headings, is body text.
// The one collision left is a body line that looks exactly like a section
// header (`## todo`); that line is written with a leading backslash and the
// backslash is removed again on read, so the editor always shows what was
// typed.
//
// Everything in this module is pure. Reading and writing live in log.ts.

const SECTION_HEADER = /^## ([a-z0-9][a-z0-9-]*)[ \t]*$/;
const ESCAPED_SECTION_HEADER = /^\\+## [a-z0-9][a-z0-9-]*[ \t]*$/;

export interface DayFile {
  /** The first line when it is a `# ` title, kept verbatim. */
  title: string | null;
  /** Anything between the title and the first section, kept verbatim. */
  preamble: string;
  sections: Array<{ id: string; body: string }>;
}

export function parseDay(text: string): DayFile {
  // Windows line endings: a file saved by a Windows editor must still parse.
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let title: string | null = null;
  let start = 0;
  const firstContent = lines.findIndex((line) => line.trim().length > 0);
  if (firstContent !== -1 && lines[firstContent].startsWith("# ")) {
    title = lines[firstContent].trimEnd();
    start = firstContent + 1;
  }

  const preamble: string[] = [];
  const sections: DayFile["sections"] = [];
  let current: { id: string; lines: string[] } | null = null;
  const close = () => {
    if (current) sections.push({ id: current.id, body: unescapeBody(current.lines).trim() });
  };

  for (const line of lines.slice(start)) {
    const header = SECTION_HEADER.exec(line);
    if (header) {
      close();
      current = { id: header[1], lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  close();

  return { title, preamble: preamble.join("\n").trim(), sections };
}

export function serializeDay(day: DayFile): string {
  const blocks: string[] = [];
  if (day.title) blocks.push(day.title);
  if (day.preamble.trim().length > 0) blocks.push(day.preamble.trim());
  for (const section of day.sections) {
    if (section.body.trim().length === 0) continue;
    blocks.push(`## ${section.id}`, escapeBody(section.body.trim()));
  }
  return blocks.length === 0 ? "" : `${blocks.join("\n\n")}\n`;
}

function escapeBody(body: string): string {
  return body
    .split("\n")
    .map((line) =>
      SECTION_HEADER.test(line) || ESCAPED_SECTION_HEADER.test(line) ? `\\${line}` : line,
    )
    .join("\n");
}

function unescapeBody(lines: string[]): string {
  return lines.map((line) => (ESCAPED_SECTION_HEADER.test(line) ? line.slice(1) : line)).join("\n");
}

export interface DayMergeInput {
  /** The file as it is on disk right now. */
  disk: DayFile;
  /** Each managed slot's text as this tab last read or wrote it. */
  base: Record<string, string>;
  /** Each managed slot's text as it is in the editor now. */
  mine: Record<string, string>;
  /** Slot ids this page owns, in display order. Other sections pass through. */
  managed: string[];
  /** Title to use when the file has none yet. */
  defaultTitle: string;
}

export interface DayMergeResult {
  day: DayFile;
  /** What each managed slot holds after the merge. */
  sections: Record<string, string>;
  /** Slots whose text was taken from disk because only the disk copy changed. */
  adopted: string[];
  /** Slots changed both here and on disk. The editor's text wins the file. */
  conflicts: string[];
  /** True when the editor's text differs from the file for at least one slot. */
  changed: boolean;
}

/**
 * Three-way merge, one slot at a time. Whoever changed a slot since `base`
 * keeps it; when both sides changed the same slot the editor's text is
 * written and the slot is reported so the caller can keep the disk copy
 * somewhere safe.
 */
export function mergeDay({
  disk,
  base,
  mine,
  managed,
  defaultTitle,
}: DayMergeInput): DayMergeResult {
  const onDisk = new Map(disk.sections.map((s) => [s.id, s.body]));
  const sections: Record<string, string> = {};
  const adopted: string[] = [];
  const conflicts: string[] = [];
  let changed = false;

  for (const id of managed) {
    const baseText = (base[id] ?? "").trim();
    const mineText = (mine[id] ?? "").trim();
    const diskText = (onDisk.get(id) ?? "").trim();
    if (mineText === baseText) {
      sections[id] = diskText;
      if (diskText !== mineText) adopted.push(id);
    } else {
      sections[id] = mineText;
      if (diskText !== mineText) changed = true;
      if (diskText !== baseText && diskText !== mineText) conflicts.push(id);
    }
  }

  const isManaged = new Set(managed);
  const written = new Set<string>();
  const merged: DayFile["sections"] = [];
  for (const section of disk.sections) {
    if (isManaged.has(section.id)) {
      merged.push({ id: section.id, body: sections[section.id] });
      written.add(section.id);
    } else {
      merged.push(section);
    }
  }
  for (const id of managed) {
    if (!written.has(id)) merged.push({ id, body: sections[id] });
  }

  return {
    day: { title: disk.title ?? `# ${defaultTitle}`, preamble: disk.preamble, sections: merged },
    sections,
    adopted,
    conflicts,
    changed,
  };
}
