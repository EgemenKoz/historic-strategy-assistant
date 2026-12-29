import { describe, expect, it } from "vitest";
import { chunkDocument, searchText } from "./chunk.ts";

/** A paragraph of about the given number of tokens that starts with its name. */
const paragraph = (name: string, tokens: number) =>
  `${name} `.padEnd(tokens * 4 - 1, "x").concat(".");

const chunk = (...blocks: string[]) => chunkDocument("Kursk", blocks.join("\n\n"));

/** Names of the paragraphs in each chunk, grouped by parent. */
function layout(chunks: ReturnType<typeof chunk>) {
  const parents: string[][] = [];
  for (const { parentIndex, content } of chunks) {
    parents[parentIndex] ??= [];
    parents[parentIndex].push(
      content
        .split("\n\n")
        .map((text) => text.split(" ")[0])
        .join("+"),
    );
  }
  return parents;
}

describe("chunkDocument", () => {
  it("returns a short document without headings as one chunk", () => {
    expect(chunk("One.", "Two.")).toEqual([
      {
        chunkIndex: 0,
        parentIndex: 0,
        headingPath: "Kursk",
        content: "One.\n\nTwo.",
        tokenCount: 5,
        contentHash: expect.stringMatching(/^[0-9a-f]{64}$/),
      },
    ]);
  });

  it("returns nothing for an empty document", () => {
    expect(chunk("")).toEqual([]);
  });

  it("never puts two sections in one chunk, but lets small ones share a parent", () => {
    const chunks = chunk(
      "## Strength",
      "### German",
      "- 780,900 men",
      "### Soviet",
      "- 1,910,361 men",
    );
    expect(chunks.map(({ headingPath, content }) => [headingPath, content])).toEqual([
      ["Kursk > Strength > German", "- 780,900 men"],
      ["Kursk > Strength > Soviet", "- 1,910,361 men"],
    ]);
    expect(chunks.map(({ parentIndex }) => parentIndex)).toEqual([0, 0]);
  });

  it("splits a section that is too long for one parent evenly, between paragraphs", () => {
    const blocks = ["A", "B", "C", "D", "E"].map((name) => paragraph(name, 230));
    expect(layout(chunk("## Battle", ...blocks))).toEqual([
      ["A", "B"],
      ["C", "D", "E"],
    ]);
  });

  it("gives the subsections of a long section parents of their own", () => {
    const chunks = chunk(
      "## Battle",
      paragraph("Intro", 100),
      "### North",
      paragraph("North", 500),
      "### South",
      paragraph("South", 500),
    );
    expect(layout(chunks)).toEqual([["Intro"], ["North"], ["South"]]);
  });

  it("puts short paragraphs together and leaves a long one whole", () => {
    const chunks = chunk(paragraph("A", 60), paragraph("B", 60), paragraph("Long", 600));
    expect(layout(chunks)).toEqual([["A+B", "Long"]]);
  });

  it("keeps a table with its caption and a quotation with its introduction", () => {
    const table = `| Men |\n| --- |\n| ${"1".repeat(900)} |`;
    const chunks = chunk(
      paragraph("Before", 240),
      "Operation Citadel",
      table,
      "Zhukov wrote:",
      paragraph("Quotation", 240),
    );
    expect(chunks.map(({ content }) => content)).toEqual([
      paragraph("Before", 240),
      `Operation Citadel\n\n${table}`,
      `Zhukov wrote:\n\n${paragraph("Quotation", 240)}`,
    ]);
  });

  it("changes the hash when only the heading changes, as the embedding does too", () => {
    const [german] = chunk("## German", "- 9,467 guns");
    const [soviet] = chunk("## Soviet", "- 9,467 guns");
    expect(german?.content).toBe(soviet?.content);
    expect(german?.contentHash).not.toBe(soviet?.contentHash);
  });
});

describe("searchText", () => {
  it("puts the heading path above the content", () => {
    expect(searchText({ headingPath: "Kursk > Strength", content: "- 780,900 men" })).toBe(
      "Kursk > Strength\n\n- 780,900 men",
    );
  });
});
