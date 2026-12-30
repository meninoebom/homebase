// markdown-preview — project raw markdown into the accordion's expanded view.
//
// The preview keeps each list under the line that introduces it. People label
// lists with plain lines ("What do I want to teach?") as often as with `#`
// headings, so both work as labels.

export interface PreviewItem {
  text: string;
  /** Null when the line is an ordinary bullet rather than a checkbox. */
  done: boolean | null;
}

export interface PreviewSection {
  heading: string | null;
  /** First paragraph: prose under the heading, or the list's label when there is no heading. */
  intro: string | null;
  items: PreviewItem[];
  ordered: boolean;
}

const HEADING_RE = /^#{1,6}\s+(.*?)\s*#*$/;
const ITEM_RE = /^(?:[-*]|(\d+)\.)(?:\s+(.*))?$/;
const CHECKBOX_RE = /^\[([ xX])\]\s*/;
const RULE_RE = /^([-*_])(?:\s*\1){2,}$/;

/** The preview is plain text, so `**bold**` and links show their words only. */
export function plain(text: string): string {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1/g, "$2")
    .replace(/(?<![\w*])([*_])(?=\S)([^*_]+?)(?<=\S)\1(?![\w*])/g, "$2")
    .replace(/`([^`]+)`/g, "$1");
}

export function extractSections(content: string): PreviewSection[] {
  const sections: PreviewSection[] = [];
  let paragraphOpen = false;

  const startSection = (heading: string | null, intro: string | null): PreviewSection => {
    const section = { heading, intro, items: [], ordered: false };
    sections.push(section);
    return section;
  };

  for (const raw of content.split("\n")) {
    const line = raw.trim();
    const current: PreviewSection | undefined = sections[sections.length - 1];

    if (line === "" || RULE_RE.test(line)) {
      paragraphOpen = false;
      continue;
    }

    const heading = HEADING_RE.exec(line);
    if (heading) {
      paragraphOpen = false;
      startSection(plain(heading[1]), null);
      continue;
    }

    const item = ITEM_RE.exec(line);
    const isNested = /^\s/.test(raw) && !!current?.items.length;
    if (isNested) continue;
    if (item) {
      paragraphOpen = false;
      const text = (item[2] ?? "").replace(CHECKBOX_RE, "").trim();
      if (text === "") continue;
      const section = current ?? startSection(null, null);
      if (section.items.length === 0) section.ordered = item[1] !== undefined;
      const box = CHECKBOX_RE.exec(item[2] ?? "");
      section.items.push({ text: plain(text), done: box ? box[1] !== " " : null });
      continue;
    }

    if (paragraphOpen && current) {
      current.intro = `${current.intro} ${plain(line)}`;
    } else if (current && current.intro === null && current.items.length === 0) {
      current.intro = plain(line);
    } else {
      startSection(null, plain(line));
    }
    paragraphOpen = true;
  }

  // Loose prose past the opening paragraph stays in the full editor.
  return sections.filter(
    (s, i) => s.items.length > 0 || (s.intro !== null && (i === 0 || s.heading !== null)),
  );
}

export interface ReadingLine {
  kind: "heading" | "item" | "text" | "gap";
  text: string;
  /** The bullet or number an item starts with. */
  marker: string;
  done: boolean | null;
  indent: number;
}

/** Every line, for reading. Unlike the preview above, nothing is left out. */
export function readingLines(content: string): ReadingLine[] {
  return content
    .trim()
    .split("\n")
    .map((raw) => {
      const line = raw.trim();
      const base = { text: "", marker: "", done: null, indent: 0 };
      if (line === "" || RULE_RE.test(line)) return { ...base, kind: "gap" };
      const heading = HEADING_RE.exec(line);
      if (heading) return { ...base, kind: "heading", text: plain(heading[1]) };
      const item = ITEM_RE.exec(line);
      if (!item) return { ...base, kind: "text", text: plain(line) };
      const box = CHECKBOX_RE.exec(item[2] ?? "");
      return {
        kind: "item",
        text: plain((item[2] ?? "").replace(CHECKBOX_RE, "")),
        marker: item[1] ? `${item[1]}.` : "•",
        done: box ? box[1] !== " " : null,
        indent: Math.min(3, Math.floor((raw.length - raw.trimStart().length) / 2)),
      };
    });
}

/** Single faint line shown under a collapsed row's title. */
export function extractCollapsedPreview(content: string): string | null {
  const [first] = extractSections(content) as (PreviewSection | undefined)[];
  return first?.intro ?? first?.items[0]?.text ?? null;
}
