import type { Embedder } from "@hsa/ai";
import { chunks, documents, EMBEDDING_DIMENSIONS } from "@hsa/db";
import { createTestDb, type TestDb } from "@hsa/db/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadDocument } from "./load.ts";
import type { SourceDocument } from "./source.ts";

/** One chunk per section: "Intro." and the text of each heading. */
const KURSK: SourceDocument = {
  id: "battle-of-kursk",
  title: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
  revision: "101",
  retrievedAt: new Date("2026-12-28T12:00:00.000Z"),
  content: "Intro.\n\n## Prelude\n\nPlans.\n\n## Aftermath\n\nLosses.",
};

/** Embeds nothing real: each text gets the next number, so a stored vector shows its call. */
function fakeEmbedder(embeddingModel = "test-embed") {
  const texts: string[] = [];
  const embedder: Embedder = {
    embeddingModel,
    embedQuery: () => Promise.reject(new Error("Loading never embeds a query")),
    embedDocuments: async (batch) =>
      batch.map((text) => {
        texts.push(text);
        const embedding = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
        embedding[0] = texts.length;
        return { embedding, model: embeddingModel };
      }),
  };
  return { embedder, texts };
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

const load = (embedder: Embedder, document: SourceDocument) =>
  loadDocument(testDb.db, embedder, "wikipedia", document);

/** Every row of both tables, ids included, to show that nothing at all was written. */
const snapshot = async () => ({
  documents: await testDb.db.select().from(documents),
  chunks: await testDb.db.select().from(chunks).orderBy(chunks.chunkIndex),
});

describe("loadDocument", () => {
  it("stores a new document with its provenance, and its chunks with their embeddings", async () => {
    const { embedder, texts } = fakeEmbedder();
    expect(await load(embedder, KURSK)).toEqual({ status: "added", embedded: 3, reused: 0 });

    // The heading path is embedded too, so that a chunk says which battle it is about.
    expect(texts[1]).toBe("Battle of Kursk > Prelude\n\nPlans.");
    const stored = await snapshot();
    expect(stored.documents).toMatchObject([
      {
        source: "wikipedia",
        sourceId: "battle-of-kursk",
        title: "Battle of Kursk",
        sourceUrl: KURSK.url,
        license: "CC BY-SA 4.0",
        metadata: { revision: "101", retrievedAt: "2026-12-28T12:00:00.000Z" },
      },
    ]);
    expect(stored.chunks.map((c) => [c.content, c.embedding[0], c.embeddingModel])).toEqual([
      ["Intro.", 1, "test-embed"],
      ["Plans.", 2, "test-embed"],
      ["Losses.", 3, "test-embed"],
    ]);
  });

  it("changes nothing when the same document is loaded again", async () => {
    const { embedder, texts } = fakeEmbedder();
    await load(embedder, KURSK);
    const before = await snapshot();

    expect(await load(embedder, KURSK)).toEqual({ status: "unchanged", embedded: 0, reused: 3 });
    expect(texts).toHaveLength(3);
    expect(await snapshot()).toEqual(before);
  });

  it("replaces the old version of a changed document and embeds only its new text", async () => {
    const { embedder, texts } = fakeEmbedder();
    await load(embedder, KURSK);
    // The new section shifts the index of the last chunk, whose text stays the same.
    const content = KURSK.content.replace("## Aftermath", "## Battle\n\nTanks.\n\n## Aftermath");
    const result = await load(embedder, { ...KURSK, revision: "102", content });

    expect(result).toEqual({ status: "updated", embedded: 1, reused: 3 });
    expect(texts.slice(3)).toEqual(["Battle of Kursk > Battle\n\nTanks."]);
    const stored = await snapshot();
    expect(stored.documents).toMatchObject([{ metadata: { revision: "102" } }]);
    expect(stored.chunks.map((c) => [c.chunkIndex, c.content, c.embedding[0]])).toEqual([
      [0, "Intro.", 1],
      [1, "Plans.", 2],
      [2, "Tanks.", 4],
      [3, "Losses.", 3],
    ]);
  });

  it("stores a new revision with the same text without embedding anything", async () => {
    const { embedder } = fakeEmbedder();
    await load(embedder, KURSK);
    const result = await load(embedder, { ...KURSK, revision: "102" });

    expect(result).toEqual({ status: "updated", embedded: 0, reused: 3 });
    expect((await snapshot()).documents).toMatchObject([{ metadata: { revision: "102" } }]);
  });

  it("embeds everything again for another embedding model", async () => {
    await load(fakeEmbedder("old-model").embedder, KURSK);
    const result = await load(fakeEmbedder("new-model").embedder, KURSK);

    expect(result).toEqual({ status: "updated", embedded: 3, reused: 0 });
    const models = (await snapshot()).chunks.map((c) => c.embeddingModel);
    expect(models).toEqual(["new-model", "new-model", "new-model"]);
  });

  it("keeps the old version complete if writing the new one fails", async () => {
    await load(fakeEmbedder().embedder, KURSK);
    const before = await snapshot();
    // The database rejects a vector of the wrong length, after the old chunks were deleted.
    const broken: Embedder = {
      ...fakeEmbedder().embedder,
      embedDocuments: async (texts) => texts.map(() => ({ embedding: [1], model: "test-embed" })),
    };

    const changed = { ...KURSK, content: `${KURSK.content}\n\nMore losses.` };
    await expect(load(broken, changed)).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });

  it("does not confuse documents of two sources that have the same id", async () => {
    const { embedder } = fakeEmbedder();
    await load(embedder, KURSK);
    await loadDocument(testDb.db, embedder, "green-books", KURSK);

    const { documents: rows } = await snapshot();
    expect(rows.map(({ source }) => source).sort()).toEqual(["green-books", "wikipedia"]);
  });
});
