import { describe, expect, it } from "vitest";
import { parseSections, type Section } from "./sections.ts";

/** Every section of the tree in reading order, as "path: blocks". */
function outline({ headingPath, blocks, subsections }: Section): string[] {
  return [`${headingPath.join(" > ")}: ${blocks.join(" / ")}`, ...subsections.flatMap(outline)];
}

const parse = (...blocks: string[]) => outline(parseSections("Kursk", blocks.join("\n\n")));

describe("parseSections", () => {
  it("nests sections and keeps the path that leads to each", () => {
    expect(
      parse("Intro.", "## Forces", "Text.", "### German", "One.", "Two.", "## Battle", "More."),
    ).toEqual([
      "Kursk: Intro.",
      "Kursk > Forces: Text.",
      "Kursk > Forces > German: One. / Two.",
      "Kursk > Battle: More.",
    ]);
  });

  it("puts all text of a document without headings in the root", () => {
    expect(parse("One.", "Two.")).toEqual(["Kursk: One. / Two."]);
  });

  it("nests by level where the article skips one", () => {
    expect(parse("## Prelude", "#### Mercury", "One.", "### Defence", "Two.")).toEqual([
      "Kursk: ",
      "Kursk > Prelude: ",
      "Kursk > Prelude > Mercury: One.",
      "Kursk > Prelude > Defence: Two.",
    ]);
  });

  it("keeps sections with the same title apart", () => {
    expect(parse("## North", "### German", "One.", "## South", "### German", "Two.")).toEqual([
      "Kursk: ",
      "Kursk > North: ",
      "Kursk > North > German: One.",
      "Kursk > South: ",
      "Kursk > South > German: Two.",
    ]);
  });

  it("keeps the lines of a list or table together in one block", () => {
    const table = "| Killed |\n| --- |\n| 426 |";
    expect(parseSections("Kursk", `- One\n  - Two\n\n${table}`).blocks).toEqual([
      "- One\n  - Two",
      table,
    ]);
  });

  it("returns an empty root for an empty document", () => {
    expect(parse("")).toEqual(["Kursk: "]);
  });
});
