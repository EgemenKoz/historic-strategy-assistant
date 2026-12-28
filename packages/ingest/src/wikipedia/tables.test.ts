import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { articleTables } from "./tables.ts";

const heading = (title: string) => `<div class="mw-heading"><h2>${title}</h2></div>`;
const table = (rows: string) => `<table class="wikitable"><tbody>${rows}</tbody></table>`;
const SMALL = table("<tr><th>Killed</th></tr><tr><td>426</td></tr>");
const SMALL_MARKDOWN = "| Killed |\n| --- |\n| 426 |";

describe("articleTables", () => {
  it("numbers sections by their heading, so that equal titles stay apart", () => {
    const html = `${SMALL}${heading("German")}<p>Text.</p>${heading("German")}${SMALL}`;
    expect(articleTables(html)).toEqual({
      tables: new Map([
        [0, SMALL_MARKDOWN],
        [2, SMALL_MARKDOWN],
      ]),
      headingCount: 2,
    });
  });

  it("keeps empty cells and fills short rows, so that columns stay aligned", () => {
    const html = table(`<tr><th>Side</th><th>Killed</th><th>Captured</th></tr>
      <tr><td>German</td><td></td><td>5</td></tr><tr><td>Greek</td></tr>`);
    expect(articleTables(html).tables.get(0)).toBe(
      [
        "| Side | Killed | Captured |",
        "| --- | --- | --- |",
        "| German |  | 5 |",
        "| Greek |  |  |",
      ].join("\n"),
    );
  });

  it("repeats a merged cell in every row it covers", () => {
    const html = table(`<tr><th>Army</th><th>Corps</th></tr>
      <tr><td rowspan="2">9th Army</td><td>XX</td></tr><tr><td>XLI</td></tr>`);
    expect(articleTables(html).tables.get(0)).toMatch(
      /\| 9th Army \| XX \|\n\| 9th Army \| XLI \|$/,
    );
  });

  it("cleans cell text: line breaks, reference marks and the cell separator", () => {
    const html = table(`<tr><th>Anti-tank and<br>artillery</th></tr>
      <tr><td>4,224<sup class="reference">[1]</sup> | c. 4,000</td></tr>`);
    expect(articleTables(html).tables.get(0)).toBe(
      "| Anti-tank and artillery |\n| --- |\n| 4,224 \\| c. 4,000 |",
    );
  });

  it("leaves out other tables and tables without data", () => {
    const layout = '<table class="navbox"><tbody><tr><td>Links</td></tr></tbody></table>';
    expect(articleTables(layout + table("<tr><th>Killed</th></tr>")).tables).toEqual(new Map());
  });

  it("converts the tables of a real section, joining their two header rows", () => {
    const html = readFileSync(
      new URL("./fixtures/battle-of-kursk-strength.html", import.meta.url),
      "utf8",
    );
    const { tables, headingCount } = articleTables(html);

    expect(headingCount).toBe(1);
    expect([...tables.keys()]).toEqual([1]);
    const [caption, citadel, secondCaption, offensive] = tables.get(1)?.split("\n\n") ?? [];
    expect(caption).toBe("Operation Citadel");
    expect(citadel?.split("\n")).toEqual([
      "|  | Men: Soviet | Men: Ratio | Men: German | Tanks: Soviet | Tanks: Ratio | Tanks: German | Guns: Soviet | Guns: Ratio | Guns: German |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| Frieser | 1,426,352 | 2.8:1 | 518,271 | 4,938 | 2:1 | 2,465 | 31,415 | 4:1 | 7,417 |",
      "| Glantz | 1,910,361 | 2.5:1 | 780,900 | 5,128 | 1.7:1 | 2,928 |  |  |  |",
    ]);
    expect(secondCaption).toBe("Red Army offensive phase");
    expect(offensive).toContain("| Glantz | 2,500,000 | 2.7:1 | 940,900 |");
  });
});
