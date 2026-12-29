import { chunks, type Db, documents, EMBEDDING_DIMENSIONS } from "@hsa/db";

/** The embedding model of the fixtures, unless one names another. */
export const TEST_MODEL = "test-embed";

/** A unit vector at an angle from the query's, which is at 0: the smaller, the more similar. */
export function vectorAt(degrees: number): number[] {
  const radians = (degrees * Math.PI) / 180;
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  vector[0] = Math.cos(radians);
  vector[1] = Math.sin(radians);
  return vector;
}

export interface ChunkFixture {
  content: string;
  degrees: number;
  /** A parent of its own if left out. */
  parentIndex?: number;
  /** The document's title if left out. */
  headingPath?: string;
  embeddingModel?: string;
}

/** Stores a document with the given chunks, in this order. */
export async function storeDocument(db: Db, title: string, fixtures: ChunkFixture[]) {
  const [document] = await db
    .insert(documents)
    .values({
      source: "test",
      sourceId: title,
      title,
      sourceUrl: `https://example.com/${title}`,
      license: "CC0",
      contentHash: "unused",
    })
    .returning({ id: documents.id });
  if (!document) {
    throw new Error("The document was not stored");
  }
  await db.insert(chunks).values(
    fixtures.map(({ degrees, ...fixture }, chunkIndex) => ({
      parentIndex: chunkIndex,
      headingPath: title,
      embeddingModel: TEST_MODEL,
      ...fixture,
      documentId: document.id,
      chunkIndex,
      contentHash: "unused",
      tokenCount: 1,
      embedding: vectorAt(degrees),
    })),
  );
}
