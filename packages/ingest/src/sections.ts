/** A heading of a document with the text under it. */
export interface Section {
  /** The titles that lead here, from the document's own, e.g. ["Battle of Kursk", "Prelude"]. */
  headingPath: string[];
  /** Paragraphs, lists and tables directly under the heading, before any subsection. */
  blocks: string[];
  subsections: Section[];
}

/** A section that later headings may still add subsections to, inside the one around it. */
interface OpenSection {
  level: number;
  section: Section;
  parent?: OpenSection;
}

const HEADING = /^(#{2,6}) (.+)$/;

/**
 * Reads a document's Markdown, with blank lines between its blocks, into a tree of sections.
 * The root stands for the document itself: its blocks are the introduction, or all of the
 * text if there are no headings.
 */
export function parseSections(title: string, markdown: string): Section {
  const root: Section = { headingPath: [title], blocks: [], subsections: [] };
  let open: OpenSection = { level: 1, section: root };

  for (const block of markdown.split("\n\n")) {
    const [, marks, heading] = HEADING.exec(block) ?? [];
    if (marks === undefined || heading === undefined) {
      if (block !== "") {
        open.section.blocks.push(block);
      }
      continue;
    }
    // Comparing levels, not counting them: articles skip some, e.g. from "##" to "####".
    while (open.parent && open.level >= marks.length) {
      open = open.parent;
    }
    const section: Section = {
      headingPath: [...open.section.headingPath, heading],
      blocks: [],
      subsections: [],
    };
    open.section.subsections.push(section);
    open = { level: marks.length, section, parent: open };
  }
  return root;
}
