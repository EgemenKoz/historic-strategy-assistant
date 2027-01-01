import { describe, expect, it } from "vitest";
import { checkCitations, linkCitations, type Passage } from "./citations.ts";

const passage = (number: number): Passage => ({
  number,
  seenBefore: false,
  chunkId: `chunk-${number}`,
  headingPath: "Battle of Kursk",
  text: "Text.",
  documentTitle: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
});
const PASSAGES = [passage(1), passage(2), passage(3)];

const check = (answer: string) => {
  const { cited, unknown } = checkCitations(answer, PASSAGES);
  return { cited: cited.map(({ number }) => number), unknown };
};

describe("checkCitations", () => {
  it("returns each cited passage once, in the order of the answer", () => {
    expect(check("It snowed [3]. They held [1]. It snowed on [3].")).toEqual({
      cited: [3, 1],
      unknown: [],
    });
  });

  it("reads several citations of one sentence", () => {
    expect(check("They held [1, 2][3].")).toEqual({ cited: [1, 2, 3], unknown: [] });
  });

  it("reports numbers that no search returned", () => {
    expect(check("They held [1, 9].")).toEqual({ cited: [1], unknown: [9] });
  });

  it("ignores brackets that are not citations", () => {
    expect(check("The [northern] road, [see 1] and 1943.")).toEqual({ cited: [], unknown: [] });
  });
});

describe("linkCitations", () => {
  const link = (answer: string) => linkCitations(answer, PASSAGES, (number) => `#p${number}`);

  it("links each number of a citation", () => {
    expect(link("They held [1, 2][3].")).toBe("They held [1](#p1) [2](#p2)[3](#p3).");
  });

  it("does not link numbers that no search returned", () => {
    expect(link("They held [9](https://example.com).")).toBe(
      "They held \\[9\\](https://example.com).",
    );
  });

  it("leaves other text as it is", () => {
    expect(link("The [northern] road in 1943.")).toBe("The [northern] road in 1943.");
  });
});
