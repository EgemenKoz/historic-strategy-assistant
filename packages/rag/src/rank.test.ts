import { chunks, documents, EMBEDDING_DIMENSIONS } from "@hsa/db";
import { createTestDb, type TestDb } from "@hsa/db/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rankChunks } from "./rank.ts";

/** A unit vector at an angle from the query's, which is at 0: the smaller, the more similar. */
function vectorAt(degrees: number): number[] {
  const radians = (degrees * Math.PI) / 180;
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  vector[0] = Math.cos(radians);
  vector[1] = Math.sin(radians);
  return vector;
}

/**
 * The fused score of a chunk with these places in the two lists. Compared to 10 decimals:
 * neighbouring places differ by 0.0003, which closeTo's default of 2 would not notice.
 */
const scoreOf = (...ranks: number[]) =>
  expect.closeTo(
    ranks.reduce((score, rank) => score + 1 / (60 + rank), 0),
    10,
  );

interface Fixture {
  content: string;
  degrees: number;
  embeddingModel?: string;
}

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(() => testDb?.drop());
beforeEach(async () => {
  // Chunks go with their document, by cascade.
  await testDb.db.delete(documents);
});

/** Stores the fixtures as chunks of one document. */
async function store(fixtures: Fixture[]) {
  const [document] = await testDb.db
    .insert(documents)
    .values({
      source: "test",
      sourceId: "kursk",
      title: "Kursk",
      sourceUrl: "https://example.com/kursk",
      license: "CC0",
      contentHash: "unused",
    })
    .returning({ id: documents.id });
  if (!document) {
    throw new Error("The document was not stored");
  }
  await testDb.db.insert(chunks).values(
    fixtures.map(({ content, degrees, embeddingModel = "test-embed" }, chunkIndex) => ({
      documentId: document.id,
      chunkIndex,
      parentIndex: chunkIndex,
      headingPath: "Kursk",
      content,
      contentHash: "unused",
      tokenCount: 1,
      embedding: vectorAt(degrees),
      embeddingModel,
    })),
  );
}

/** Ranks the stored chunks and returns their contents and scores, best first. */
async function rank(text: string) {
  const query = { text, embedding: vectorAt(0), embeddingModel: "test-embed" };
  const ranked = await rankChunks(testDb.db, query);
  const stored = await testDb.db.select().from(chunks);
  const contents = new Map(stored.map(({ id, content }) => [id, content]));
  return ranked.map(({ id, score }) => [contents.get(id), score]);
}

describe("rankChunks", () => {
  it("orders by similarity when no chunk has the words of the query", async () => {
    await store([
      { content: "Far.", degrees: 80 },
      { content: "Near.", degrees: 10 },
      { content: "Between.", degrees: 40 },
    ]);
    expect(await rank("panzer")).toEqual([
      ["Near.", scoreOf(1)],
      ["Between.", scoreOf(2)],
      ["Far.", scoreOf(3)],
    ]);
  });

  it("puts a chunk that both searches find above the most similar one", async () => {
    await store([
      { content: "Tanks met.", degrees: 10 },
      { content: "The battle of Prokhorovka.", degrees: 40 },
    ]);
    expect(await rank("Prokhorovka")).toEqual([
      ["The battle of Prokhorovka.", scoreOf(2, 1)],
      ["Tanks met.", scoreOf(1)],
    ]);
  });

  it("matches words only if the chunk has all of them, in any form", async () => {
    await store([
      { content: "Nothing.", degrees: 10 },
      { content: "One tank.", degrees: 20 },
      { content: "Tanks were destroyed.", degrees: 30 },
    ]);
    expect(await rank("destroy the tank")).toEqual([
      ["Tanks were destroyed.", scoreOf(3, 1)],
      ["Nothing.", scoreOf(1)],
      ["One tank.", scoreOf(2)],
    ]);
  });

  it("does not compare vectors of another model, but still finds their text", async () => {
    await store([
      { content: "Near, by another model.", degrees: 0, embeddingModel: "old-embed" },
      { content: "Citadel, by another model.", degrees: 0, embeddingModel: "old-embed" },
      { content: "Far.", degrees: 80 },
    ]);
    const ranked = await rank("citadel");
    expect(ranked).toHaveLength(2);
    expect(ranked).toEqual(
      expect.arrayContaining([
        ["Citadel, by another model.", scoreOf(1)],
        ["Far.", scoreOf(1)],
      ]),
    );
  });

  it("returns nothing when nothing is stored", async () => {
    expect(await rank("Prokhorovka")).toEqual([]);
  });
});
