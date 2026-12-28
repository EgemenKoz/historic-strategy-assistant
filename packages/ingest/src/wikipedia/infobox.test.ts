import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { infoboxFigures } from "./infobox.ts";

/** An infobox with two sides and the given cells in its strength row. */
function infobox(strength: string[], sides = ["Germany", "Soviet Union"]) {
  const cells = (contents: string[]) => contents.map((html) => `<td>${html}</td>`).join("");
  return `<table class="infobox"><tbody>
    <tr><th colspan="2">Belligerents</th></tr><tr>${cells(sides)}</tr>
    <tr><th colspan="2">Strength</th></tr><tr>${cells(strength)}</tr>
  </tbody></table>`;
}

/** The list written for a strength cell with the given HTML. */
function listOf(cell: string) {
  return infoboxFigures(infobox([cell, ""]))
    .split("\n\n")
    .at(-1);
}

describe("infoboxFigures", () => {
  it("writes one heading per side", () => {
    expect(infoboxFigures(infobox(["780,900 men", "1,910,361 men"]))).toBe(
      [
        "## Strength and casualties",
        "### Strength: Germany",
        "- 780,900 men",
        "### Strength: Soviet Union",
        "- 1,910,361 men",
      ].join("\n\n"),
    );
  });

  it("names every country of a side but not the side's own label", () => {
    const sides = ["<b>Allies:</b><br>United Kingdom<br>&nbsp;• India", "Germany"];
    expect(infoboxFigures(infobox(["1", "2"], sides))).toContain(
      "### Strength: United Kingdom, India\n",
    );
  });

  it("does not put a figure for the whole cell under the last phase", () => {
    const cell = `<ul><li><b>Operation Citadel:</b><ul><li>2,928 tanks</li></ul></li>
      <li>2,110 aircraft</li></ul>`;
    expect(listOf(cell)).toBe("- Operation Citadel:\n  - 2,928 tanks\n- 2,110 aircraft");
  });

  it("nests figures under a bold total", () => {
    expect(listOf("<b>Total: 361,367</b><div><ul><li>81,116 dead</li></ul></div>")).toBe(
      "- Total: 361,367\n  - 81,116 dead",
    );
  });

  it("joins a line that was only wrapped", () => {
    expect(listOf("300,000+ (6th Army and<br>4th Panzer Army)<br>5,764<br>(deaths only)")).toBe(
      "- 300,000+ (6th Army and 4th Panzer Army)\n- 5,764 (deaths only)",
    );
  });

  it("drops marks, empty items and pointers to other sections", () => {
    const cell = `<ul><li>80,000<sup class="noprint">[<i>disputed</i>]</sup></li><li></li>
      <li>20,000 casualties (at least): (see Casualties section)</li></ul>See <a>§ Casualties</a>`;
    expect(listOf(cell)).toBe("- 80,000\n- 20,000 casualties (at least)");
  });

  it("returns an empty string without an infobox or without figures", () => {
    expect(infoboxFigures("<p>Text.</p>")).toBe("");
    expect(infoboxFigures(infobox(["", ""]))).toBe("");
  });

  it("converts the infobox of a real article", () => {
    const html = readFileSync(
      new URL("./fixtures/battle-of-crete-infobox.html", import.meta.url),
      "utf8",
    );
    const markdown = infoboxFigures(html);

    expect(markdown.match(/^#.*/gm)).toEqual([
      "## Strength and casualties",
      "### Strength: United Kingdom, Greece, New Zealand, Australia",
      "### Strength: Germany, Italy",
      "### Casualties and losses: United Kingdom, Greece, New Zealand, Australia",
      "### Casualties and losses: Germany, Italy",
      "### Casualties and losses: overall",
    ]);
    // Two levels of labels, and a footnote mark after "125 damaged".
    expect(markdown).toContain(
      [
        "- Material:",
        "  - Luftwaffe:",
        "    - 284 aircraft lost, 125 damaged",
        "  - Italy:",
        "    - 1 destroyer damaged",
        "    - 1 torpedo boat damaged",
        "- Total:",
        "  - 5,894 casualties",
      ].join("\n"),
    );
    expect(markdown).toMatch(/- Over 500 Greek civilians executed by Axis soldiers\.$/);
  });
});
