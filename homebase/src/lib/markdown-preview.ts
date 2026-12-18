// markdown-preview — project raw markdown into the accordion's expanded view.
//
// The preview keeps each list under the line that introduces it. People label
// lists with plain lines ("What do I want to teach?") as often as with `#`
// headings, so both work as labels.

export interface PreviewSection {
  heading: string | null;
  /** First paragraph: prose under the heading, or the list's label when there is no heading. */
  intro: string | null;
  items: string[];
  ordered: boolean;
}

const HEADING_RE = /^#{1,6}\s+(.*?)\s*#*$/;
const ITEM_RE = /^(?:[-*]|(\d+)\.)(?:\s+(.*))?$/;
const CHECKBOX_RE = /^\[[ xX]\]\s*/;
const RULE_RE = /^([-*_])(?:\s*\1){2,}$/;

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
      startSection(heading[1], null);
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
      section.items.push(text);
      continue;
    }

    if (paragraphOpen && current) {
      current.intro = `${current.intro} ${line}`;
    } else if (current && current.intro === null && current.items.length === 0) {
      current.intro = line;
    } else {
      startSection(null, line);
    }
    paragraphOpen = true;
  }

  // Loose prose past the opening paragraph stays in the full editor.
  return sections.filter(
    (s, i) => s.items.length > 0 || (s.intro !== null && (i === 0 || s.heading !== null)),
  );
}

/** Single faint line shown under a collapsed row's title. */
export function extractCollapsedPreview(content: string): string | null {
  const [first] = extractSections(content) as (PreviewSection | undefined)[];
  return first?.intro ?? first?.items[0] ?? null;
}
