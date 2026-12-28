/** Sections that list sources or links instead of describing the battle, in lower case. */
const BACK_MATTER = new Set([
  "see also",
  "notes",
  "footnotes",
  "references",
  "citations",
  "sources",
  "bibliography",
  "further reading",
  "external links",
]);

/** A wiki heading: the same number of "=" on both sides, e.g. "=== Soviet army ===". */
const HEADING = /^(={2,6}) *(.+?) *\1$/;

/** \s also matches the thin and non-breaking spaces Wikipedia puts around numbers. */
function collapseSpaces(line: string): string {
  return line.replace(/\s+/g, " ").trim();
}

/** Headings in an extract, including those cleanExtract drops. */
export function countHeadings(extract: string): number {
  return extract.split("\n").filter((line) => HEADING.test(collapseSpaces(line))).length;
}

/**
 * Turns a TextExtracts plain-text extract (exsectionformat=wiki) into Markdown. Wikipedia
 * has already removed infoboxes, navboxes and reference marks, which leaves four things:
 *
 * - "== X ==" headings become "## X".
 * - Back matter is dropped, together with its subsections.
 * - Headings with no text under them are dropped, e.g. a gallery whose images are gone.
 * - Every line becomes its own paragraph: extracts put a single newline between paragraphs,
 *   which Markdown would join into one.
 *
 * Extracts leave out tables too. Those passed in, numbered as articleTables does, are added at
 * the end of their section: the extract does not tell between which paragraphs they stood.
 */
export function cleanExtract(
  extract: string,
  tables: ReadonlyMap<number, string> = new Map(),
): string {
  const blocks: string[] = [];
  // Headings wait here until text follows them, so an empty section is never written.
  let pending: { level: number; title: string }[] = [];
  // Level of the back-matter section being skipped, if any.
  let skippedLevel: number | undefined;
  // Counts every heading, also skipped ones, to find the tables of the current section.
  let section = 0;

  function write(text: string) {
    blocks.push(...pending.map(({ level, title }) => `${"#".repeat(level)} ${title}`), text);
    pending = [];
  }

  function endSection() {
    const table = tables.get(section);
    if (table !== undefined && skippedLevel === undefined) {
      write(table);
    }
    section += 1;
  }

  for (const rawLine of extract.split("\n")) {
    const line = collapseSpaces(rawLine);
    if (line === "") {
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      endSection();
      const [, marks = "", title = ""] = heading;
      const level = marks.length;
      if (skippedLevel !== undefined && level > skippedLevel) {
        continue;
      }
      skippedLevel = BACK_MATTER.has(title.toLowerCase()) ? level : undefined;
      // A heading at the same or a higher level ends the sections still waiting for text.
      pending = pending.filter((waiting) => waiting.level < level);
      if (skippedLevel === undefined) {
        pending.push({ level, title });
      }
      continue;
    }

    if (skippedLevel === undefined) {
      write(line);
    }
  }
  endSection();

  return blocks.join("\n\n");
}
