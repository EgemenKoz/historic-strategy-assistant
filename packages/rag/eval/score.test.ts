import { describe, expect, it } from "vitest";
import { findRank, scoreRank } from "./score.ts";

const passages = [
  { article: "Kursk", quote: "three defensive belts" },
  { article: "Crete", quote: "the largest airfield" },
];

describe("findRank", () => {
  it("returns the place of the first result with any of the passages", () => {
    const results = [
      { documentTitle: "Kursk", text: "Tanks." },
      { documentTitle: "Crete", text: "It was the largest airfield." },
      { documentTitle: "Kursk", text: "They built three defensive belts." },
    ];
    expect(findRank(results, passages)).toBe(2);
  });

  it("does not accept the words of a passage in another article", () => {
    const results = [{ documentTitle: "Crete", text: "They built three defensive belts." }];
    expect(findRank(results, passages)).toBeUndefined();
  });

  it("returns undefined when there are no results", () => {
    expect(findRank([], passages)).toBeUndefined();
  });
});

describe("scoreRank", () => {
  it.each([
    [1, { "hit@1": 1, "hit@5": 1, MRR: 1 }],
    [4, { "hit@1": 0, "hit@5": 1, MRR: 0.25 }],
    [undefined, { "hit@1": 0, "hit@5": 0, MRR: 0 }],
  ])("scores place %s", (rank, scores) => {
    expect(scoreRank(rank)).toEqual(scores);
  });
});
