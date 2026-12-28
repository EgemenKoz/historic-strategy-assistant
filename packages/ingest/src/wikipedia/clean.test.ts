import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanExtract } from "./clean.ts";

describe("cleanExtract", () => {
  it("turns wiki headings into Markdown headings of the same level", () => {
    expect(cleanExtract("Intro.\n\n\n== Battle ==\nText.\n\n\n=== First phase ===\nMore.")).toBe(
      "Intro.\n\n## Battle\n\nText.\n\n### First phase\n\nMore.",
    );
  });

  it("separates paragraphs that the extract puts on consecutive lines", () => {
    expect(cleanExtract("One.\nTwo.")).toBe("One.\n\nTwo.");
  });

  it("drops back matter with its subsections and keeps a section that follows it", () => {
    const extract =
      "== Notes ==\nA note.\n=== Online ===\nA link.\n== Aftermath ==\nText.\n== See Also ==\nA page.";
    expect(cleanExtract(extract)).toBe("## Aftermath\n\nText.");
  });

  it("drops a back-matter subsection without dropping the section that contains it", () => {
    expect(cleanExtract("== Battle ==\nText.\n=== Notes ===\nA note.\n=== Result ===\nMore.")).toBe(
      "## Battle\n\nText.\n\n### Result\n\nMore.",
    );
  });

  it("drops headings without text but keeps a parent whose subsection has some", () => {
    expect(cleanExtract("== Gallery ==\n\n== Forces ==\n=== Air ===\n=== Naval ===\nShips.")).toBe(
      "## Forces\n\n### Naval\n\nShips.",
    );
  });

  it("collapses repeated, thin and non-breaking spaces", () => {
    expect(cleanExtract("c.\u2009500,000  mines,\u00a018 miles ")).toBe(
      "c. 500,000 mines, 18 miles",
    );
  });

  it("returns an empty string when nothing is left", () => {
    expect(cleanExtract("== References ==\nA book.")).toBe("");
  });

  it("adds a table after the text of its own section, before its subsections", () => {
    const extract = "Intro.\n== Losses ==\nText.\n=== German ===\nMore.";
    expect(cleanExtract(extract, new Map([[1, "| 426 |"]]))).toBe(
      "Intro.\n\n## Losses\n\nText.\n\n| 426 |\n\n### German\n\nMore.",
    );
  });

  it("keeps a section that holds only a table, with the heading above it", () => {
    const extract = "== Forces ==\n=== Strength ===\n=== Gallery ===\n== Battle ==\nText.";
    expect(cleanExtract(extract, new Map([[2, "| 426 |"]]))).toBe(
      "## Forces\n\n### Strength\n\n| 426 |\n\n## Battle\n\nText.",
    );
  });

  it("drops tables in back matter but counts its headings", () => {
    const extract = "== Notes ==\nA note.\n=== Online ===\nA link.\n== Aftermath ==";
    const tables = new Map([
      [1, "| note |"],
      [2, "| link |"],
      [3, "| 426 |"],
    ]);
    expect(cleanExtract(extract, tables)).toBe("## Aftermath\n\n| 426 |");
  });

  describe("on a real article", () => {
    const extract = readFileSync(
      new URL("./fixtures/battle-of-suomussalmi.txt", import.meta.url),
      "utf8",
    );
    const lines = cleanExtract(extract).split("\n\n");

    it("keeps the article's own headings, in order", () => {
      expect(lines.filter((line) => line.startsWith("#"))).toEqual([
        "## Order of battle",
        "### Soviet army",
        "### Finnish army",
        "## Course of battle",
        "## Outcome",
        "## Casualties",
        "## Analysis",
      ]);
    });

    it("starts with the introduction and ends with the last sentence of the analysis", () => {
      expect(lines.at(0)).toMatch(/^The Battle of Suomussalmi was fought between/);
      expect(lines.at(-1)).toMatch(/Rough weather also favoured comparatively simple plans\.$/);
    });

    it("leaves no wiki headings or bibliography entries", () => {
      const markdown = lines.join("\n\n");
      expect(markdown).not.toMatch(/^=/m);
      expect(markdown).not.toContain("ISBN");
    });
  });
});
