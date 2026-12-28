import type { CheerioAPI } from "cheerio";
import { loadArticle } from "./html.ts";

type Table = ReturnType<CheerioAPI["root"]>[number]["children"][number];

export interface ArticleTables {
  /**
   * Markdown tables by the section they are in: 0 is the introduction, 1 the section under the
   * first heading, and so on. Sections are numbered because titles repeat within an article,
   * e.g. "German" under two different battles.
   */
  tables: Map<number, string>;
  /** Headings in the article, to check that another copy of it has the same sections. */
  headingCount: number;
}

/** Returns the article's data tables as Markdown. */
export function articleTables(html: string): ArticleTables {
  const $ = loadArticle(html);
  const tables = new Map<number, string>();
  let section = 0;

  // "wikitable" is the class of data tables; navigation, notices and layout use others.
  for (const element of $(".mw-heading > :header, table.wikitable")) {
    if (element.name !== "table") {
      section += 1;
      continue;
    }
    const markdown = toMarkdown($, element);
    if (markdown !== "") {
      const earlier = tables.get(section);
      tables.set(section, earlier ? `${earlier}\n\n${markdown}` : markdown);
    }
  }
  return { tables, headingCount: section };
}

/** Writes the caption as a line of its own, followed by the table. */
function toMarkdown($: CheerioAPI, table: Table): string {
  $(table).find("br").replaceWith(" ");
  const { header, body } = readTable($, table);
  if (body.length === 0) {
    return "";
  }
  const lines = [header, header.map(() => "---"), ...body].map((row) => `| ${row.join(" | ")} |`);
  const caption = cleanText($(table).children("caption").text());
  return [caption, lines.join("\n")].filter((part) => part !== "").join("\n\n");
}

/**
 * Reads a table into rows of equal length. Markdown has no merged cells, so their text is
 * repeated in every cell they cover, and it has a single header row, so several are joined:
 * "Men" above "Soviet" becomes "Men: Soviet".
 */
function readTable($: CheerioAPI, table: Table): { header: string[]; body: string[][] } {
  const grid: string[][] = [];
  let headerRows = 0;

  $(table)
    .find("tr")
    .each((y, tr) => {
      const cells = $(tr).children("th, td");
      if (headerRows === y && cells.length > 0 && cells.is("td") === false) {
        headerRows += 1;
      }
      for (const cell of cells) {
        const text = cleanText($(cell).text());
        const row = rowAt(grid, y);
        // Cells merged from the rows above already take some of the columns.
        let x = 0;
        while (row[x] !== undefined) {
          x += 1;
        }
        for (let dy = 0; dy < span($(cell).attr("rowspan")); dy++) {
          for (let dx = 0; dx < span($(cell).attr("colspan")); dx++) {
            rowAt(grid, y + dy)[x + dx] = text;
          }
        }
      }
    });

  const width = Math.max(0, ...grid.map((row) => row.length));
  const rows = grid.map((row) => Array.from({ length: width }, (_, x) => row[x] ?? ""));
  const header = Array.from({ length: width }, (_, x) => {
    const texts = rows.slice(0, headerRows).map((row) => row[x] ?? "");
    return [...new Set(texts)].filter((text) => text !== "").join(": ");
  });
  const body = rows.slice(headerRows).filter((row) => row.some((text) => text !== ""));
  return { header, body };
}

/** The grid's row at the given index, added if it does not exist yet. */
function rowAt(grid: string[][], y: number): string[] {
  grid[y] ??= [];
  return grid[y];
}

/** The number of columns or rows a cell covers: 1 unless the attribute says more. */
function span(attribute: string | undefined): number {
  return Math.max(1, Number.parseInt(attribute ?? "1", 10) || 1);
}

/** Collapses whitespace and escapes the character that separates Markdown cells. */
function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim().replaceAll("|", "\\|");
}
