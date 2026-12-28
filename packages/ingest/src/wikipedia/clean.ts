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

/**
 * Turns a TextExtracts plain-text extract (exsectionformat=wiki) into Markdown. Wikipedia
 * has already removed infoboxes, navboxes and reference marks, which leaves four things:
 *
 * - "== X ==" headings become "## X".
 * - Back matter is dropped, together with its subsections.
 * - Headings with no text under them are dropped, e.g. a gallery whose images are gone.
 * - Every line becomes its own paragraph: extracts put a single newline between paragraphs,
 *   which Markdown would join into one.
 */
export function cleanExtract(extract: string): string {
  const blocks: string[] = [];
  // Headings wait here until text follows them, so an empty section is never written.
  let pending: { level: number; title: string }[] = [];
  // Level of the back-matter section being skipped, if any.
  let skippedLevel: number | undefined;

  for (const rawLine of extract.split("\n")) {
    // \s also matches the thin and non-breaking spaces Wikipedia puts around numbers.
    const line = rawLine.replace(/\s+/g, " ").trim();
    if (line === "") {
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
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

    if (skippedLevel !== undefined) {
      continue;
    }
    blocks.push(...pending.map(({ level, title }) => `${"#".repeat(level)} ${title}`), line);
    pending = [];
  }

  return blocks.join("\n\n");
}
