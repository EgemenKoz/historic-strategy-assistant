import { type CheerioAPI, load } from "cheerio";

/** A node of the parsed page. Cheerio takes this type from a package it does not re-export. */
type HtmlNode = ReturnType<CheerioAPI["root"]>[number]["children"][number];

/** One line of an infobox cell, with the lines that belong under it. */
interface Entry {
  text: string;
  children: Entry[];
}

const FIGURE_ROWS = new Set(["Strength", "Casualties and losses"]);

/** Reference marks, footnotes, "citation needed" tags, inline CSS and location maps. */
const NOISE = "sup.reference, sup.citation, sup.noprint, style, .locmap, .switcher-container";

/** Elements that start a new line. Lists are handled separately. */
const BLOCKS = new Set(["br", "hr", "div", "p", "ul", "ol", "dl"]);

/**
 * Returns the strength and casualty figures of an article's infobox as a Markdown section, or
 * an empty string if there are none. Every heading names its side, so that a part of the
 * section still makes sense when it is read without the rest.
 */
export function infoboxFigures(html: string): string {
  const $ = load(html);
  // Some articles have a second infobox, for the campaign or a related operation.
  const infobox = $("table.infobox").first();
  infobox.find(NOISE).remove();

  let sides: string[] = [];
  let row = "";
  const blocks: string[] = [];

  for (const tr of infobox.find("> tbody > tr")) {
    const header = $(tr).children("th").text().trim();
    if (header !== "") {
      row = header;
      continue;
    }
    const cells = $(tr)
      .children("td")
      .get()
      .map((cell) => readEntries(cell.children));

    if (row === "Belligerents") {
      sides = cells.map(sideName);
    } else if (FIGURE_ROWS.has(row)) {
      cells.forEach((entries, i) => {
        if (entries.length > 0) {
          // A cell across the whole table is about no single side, e.g. civilian deaths.
          const side = cells.length > 1 ? sides[i] : "overall";
          blocks.push(`### ${row}: ${side ?? `side ${i + 1}`}`, toList(entries));
        }
      });
    }
  }

  return blocks.length > 0 ? ["## Strength and casualties", ...blocks].join("\n\n") : "";
}

/**
 * Splits a cell into lines and nests them. Editors lay cells out in many ways, but share two
 * habits: a line that starts in bold ("Operation Citadel:") introduces the lines after it, and
 * so does any line that ends with a colon, one level below. Both end with the list item they
 * are in, because what follows the item is about the whole cell again.
 */
function readEntries(nodes: HtmlNode[]): Entry[] {
  const entries: Entry[] = [];
  let boldGroup = entries;
  let group = entries;
  let line = "";
  let startsBold = false;

  function endLine() {
    const text = cleanLine(line);
    line = "";
    if (text === "") {
      return;
    }
    const previous = group.at(-1);
    if (previous && continues(previous.text, text)) {
      previous.text += ` ${text}`;
      return;
    }
    const entry: Entry = { text, children: [] };
    if (startsBold) {
      entries.push(entry);
      boldGroup = entry.children;
      group = entry.children;
    } else if (text.endsWith(":")) {
      boldGroup.push(entry);
      group = entry.children;
    } else {
      group.push(entry);
    }
  }

  function read(node: HtmlNode, bold: boolean) {
    if (node.nodeType === 3) {
      if (line.trim() === "") {
        startsBold = bold;
      }
      line += node.data;
    } else if ("attribs" in node) {
      if (node.name === "li" || node.name === "dd") {
        endLine();
        group.push(...readEntries(node.children));
        return;
      }
      const isBlock = BLOCKS.has(node.name);
      if (isBlock) {
        endLine();
      }
      for (const child of node.children) {
        read(child, bold || node.name === "b");
      }
      if (isBlock) {
        endLine();
      }
    }
  }

  for (const node of nodes) {
    read(node, false);
  }
  endLine();
  return entries;
}

/** Collapses whitespace and drops pointers to other sections, e.g. "(see § Casualties)". */
function cleanLine(line: string): string {
  return line
    .replace(/\s+/g, " ")
    .replace(/:? ?\(see [^)]*\)/i, "")
    .replace(/^ ?see .*/i, "")
    .trim();
}

/** Whether a line break only wrapped the text: inside parentheses, or right before them. */
function continues(previous: string, text: string): boolean {
  return text.startsWith("(") || previous.lastIndexOf("(") > previous.lastIndexOf(")");
}

/** Joins the countries of a side, without labels such as "Allies:". */
function sideName(entries: Entry[]): string {
  const names = (list: Entry[]): string[] =>
    list.flatMap(({ text, children }) => [
      ...(text.endsWith(":") ? [] : [text.replace(/^• /, "")]),
      ...names(children),
    ]);
  return names(entries).join(", ");
}

function toList(entries: Entry[], indent = ""): string {
  return entries
    .map(({ text, children }) => {
      const item = `${indent}- ${text}`;
      return children.length > 0 ? `${item}\n${toList(children, `${indent}  `)}` : item;
    })
    .join("\n");
}
