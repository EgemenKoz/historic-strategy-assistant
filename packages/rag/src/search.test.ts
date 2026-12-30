import { documents } from "@hsa/db";
import { createTestDb, type TestDb } from "@hsa/db/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Reranker } from "./rerank.ts";
import { createSearch, type SearchOptions } from "./search.ts";
import { type ChunkFixture, storeDocument, TEST_MODEL, vectorAt } from "./test-fixtures.ts";

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb?.drop());
beforeEach(async () => {
  // Chunks go with their document, by cascade.
  await testDb.db.delete(documents);
});

const store = (title: string, fixtures: ChunkFixture[]) =>
  storeDocument(testDb.db, title, fixtures);

/** Searches with a query embedded at 0 degrees. */
const search = (query: string, options?: SearchOptions, reranker?: Reranker) =>
  createSearch(
    testDb.db,
    { embedQuery: async () => ({ embedding: vectorAt(0), model: TEST_MODEL }) },
    reranker,
  )(query, options);

describe("search", () => {
  it("returns the whole parent of a matching chunk, with what is needed to cite it", async () => {
    await store("Kursk", [
      { content: "- 780,900 men", degrees: 20, parentIndex: 0, headingPath: "Kursk > German" },
      { content: "- 1,910,361 men", degrees: 10, parentIndex: 0, headingPath: "Kursk > Soviet" },
      { content: "- 5,128 tanks", degrees: 30, parentIndex: 0, headingPath: "Kursk > Soviet" },
    ]);
    expect(await search("How many soldiers?")).toEqual([
      {
        chunkId: expect.any(String),
        // Of the chunk that matched best, not of the first one.
        headingPath: "Kursk > Soviet",
        text: "## Kursk > German\n\n- 780,900 men\n\n## Kursk > Soviet\n\n- 1,910,361 men\n\n- 5,128 tanks",
        documentTitle: "Kursk",
        url: "https://example.com/Kursk",
        license: "CC0",
        score: expect.closeTo(1 / 61, 10),
      },
    ]);
  });

  it("ranks a parent by its best chunk, not by how many chunks it has", async () => {
    await store("Kursk", [
      { content: "Long, part 1.", degrees: 20, parentIndex: 0 },
      { content: "Long, part 2.", degrees: 30, parentIndex: 0 },
      { content: "Short.", degrees: 10, parentIndex: 1 },
    ]);
    const results = await search("panzer");
    expect(results.map(({ text }) => text)).toEqual([
      "## Kursk\n\nShort.",
      "## Kursk\n\nLong, part 1.\n\nLong, part 2.",
    ]);
  });

  it("does not mix parents of two documents that have the same index", async () => {
    await store("Kursk", [{ content: "Tanks.", degrees: 10 }]);
    await store("Crete", [{ content: "Paratroopers.", degrees: 20 }]);
    const results = await search("panzer");
    expect(results.map(({ documentTitle, text }) => [documentTitle, text])).toEqual([
      ["Kursk", "## Kursk\n\nTanks."],
      ["Crete", "## Crete\n\nParatroopers."],
    ]);
  });

  it("applies the limit to parents, not to chunks", async () => {
    await store("Kursk", [
      { content: "A1.", degrees: 10, parentIndex: 0 },
      { content: "A2.", degrees: 20, parentIndex: 0 },
      { content: "B.", degrees: 30, parentIndex: 1 },
      { content: "C.", degrees: 40, parentIndex: 2 },
    ]);
    const results = await search("panzer", { limit: 2 });
    expect(results.map(({ text }) => text)).toEqual(["## Kursk\n\nA1.\n\nA2.", "## Kursk\n\nB."]);
  });

  it("returns five results unless told otherwise", async () => {
    await store(
      "Kursk",
      Array.from({ length: 7 }, (_, i) => ({ content: `Part ${i}.`, degrees: i * 10 })),
    );
    expect(await search("panzer")).toHaveLength(5);
  });

  it("returns nothing when nothing is stored", async () => {
    expect(await search("panzer")).toEqual([]);
  });
});

describe("search with a reranker", () => {
  /** Scores a passage by the number in it, so that "Part 7." comes first. */
  const byNumber: Reranker = async (_query, passages) =>
    passages.map((passage) => Number(passage.match(/\d+/)?.[0]));

  it("returns the parents the reranker scores highest, with its scores", async () => {
    await store(
      "Kursk",
      Array.from({ length: 7 }, (_, i) => ({ content: `Part ${i + 1}.`, degrees: i * 10 })),
    );
    const results = await search("panzer", { limit: 2 }, byNumber);
    expect(results.map(({ text, score }) => [text, score])).toEqual([
      ["## Kursk\n\nPart 7.", 7],
      ["## Kursk\n\nPart 6.", 6],
    ]);
  });

  it("gives the reranker the query and the matching chunks, under their headings", async () => {
    await store("Kursk", [
      { content: "Far.", degrees: 40, parentIndex: 0, headingPath: "Kursk > Prelude" },
      { content: "Near.", degrees: 10, parentIndex: 0, headingPath: "Kursk > Battle" },
      { content: "Other.", degrees: 20, parentIndex: 1, headingPath: "Kursk > Aftermath" },
    ]);
    const calls: Parameters<Reranker>[] = [];
    await search("panzer", {}, async (...call) => {
      calls.push(call);
      return [1, 2];
    });
    expect(calls).toEqual([["panzer", ["Kursk > Battle\n\nNear.", "Kursk > Aftermath\n\nOther."]]]);
  });

  it("lets the reranker choose from the first 20 parents only", async () => {
    await store(
      "Kursk",
      Array.from({ length: 25 }, (_, i) => ({ content: `Part ${i + 1}.`, degrees: i })),
    );
    const [first] = await search("panzer", {}, byNumber);
    expect(first?.text).toBe("## Kursk\n\nPart 20.");
  });
});
