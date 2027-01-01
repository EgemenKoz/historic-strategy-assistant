import { describe, expect, it } from "vitest";
import { createReranker, type Reranker, scoreInBatches } from "./rerank.ts";

/** Stands in for the model, which is too large to download in CI. Scores a passage by length. */
function fakeModel() {
  const batches: string[][] = [];
  const scoreBatch: Reranker = async (_query, passages) => {
    batches.push(passages);
    return passages.map((passage) => passage.length);
  };
  return { batches, scoreBatch };
}

describe("scoreInBatches", () => {
  it("returns the scores in the order of the passages", async () => {
    const { scoreBatch } = fakeModel();
    expect(await scoreInBatches(scoreBatch, "query", ["ccc", "a", "bb"])).toEqual([3, 1, 2]);
  });

  it("puts passages of similar length in the same batch", async () => {
    const { batches, scoreBatch } = fakeModel();
    // Long and short in turn, ten passages: more than one batch.
    const lengths = [90, 1, 91, 2, 92, 3, 93, 4, 94, 5];
    const passages = lengths.map((length) => "x".repeat(length));
    expect(await scoreInBatches(scoreBatch, "query", passages)).toEqual(lengths);
    expect(batches.map((batch) => batch.map((passage) => passage.length))).toEqual([
      [1, 2, 3, 4, 5, 90, 91, 92],
      [93, 94],
    ]);
  });

  it("fails if the model leaves out a score", async () => {
    await expect(scoreInBatches(async () => [1], "query", ["a", "b"])).rejects.toThrow(
      "Reranker returned 1 scores for 2 passages",
    );
  });
});

describe("createReranker", () => {
  it("does not load the model when there is nothing to score", async () => {
    expect(await createReranker("/no-models-here")("query", [])).toEqual([]);
  });
});
