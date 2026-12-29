import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { Embedder } from "@hsa/ai";
import { and, chunks, type Db, documents, eq } from "@hsa/db";
import { chunkDocument, searchText } from "./chunk.ts";
import type { SourceDocument } from "./source.ts";

export interface LoadResult {
  status: "added" | "updated" | "unchanged";
  /** Chunks that were sent to the embedding model. */
  embedded: number;
  /** Chunks whose stored embedding is still valid. */
  reused: number;
}

/**
 * Makes the database hold exactly this version of a document. Safe to repeat: it compares
 * with what is stored and writes only if something differs, be it the text, the chunking
 * rules or the embedding model.
 */
export async function loadDocument(
  db: Db,
  embedder: Embedder,
  source: string,
  document: SourceDocument,
): Promise<LoadResult> {
  const { embeddingModel } = embedder;
  const row = toRow(document);
  const newChunks = chunkDocument(document.title, document.content).map((chunk) => ({
    ...chunk,
    embeddingModel,
  }));

  const stored = await findDocument(db, source, document.id);
  if (stored && isDeepStrictEqual(stored, { id: stored.id, row, chunks: newChunks })) {
    return { status: "unchanged", embedded: 0, reused: newChunks.length };
  }

  const embeddings = stored
    ? await findEmbeddings(db, stored.id, embeddingModel)
    : new Map<string, number[]>();
  const missing = newChunks.filter(({ contentHash }) => !embeddings.has(contentHash));
  // Before the transaction, which would otherwise stay open while the model works.
  const results = await embedder.embedDocuments(missing.map(searchText));
  missing.forEach(({ contentHash }, i) => {
    const result = results[i];
    if (result) {
      embeddings.set(contentHash, result.embedding);
    }
  });

  await db.transaction(async (tx) => {
    const [saved] = await tx
      .insert(documents)
      .values({ source, sourceId: document.id, ...row })
      .onConflictDoUpdate({ target: [documents.source, documents.sourceId], set: row })
      .returning({ id: documents.id });
    if (!saved) {
      throw new Error(`${document.id} was not saved`);
    }
    // Replaced rather than updated one by one: a new paragraph shifts the index of every
    // chunk after it, and the unique index on it would reject the first one moved.
    await tx.delete(chunks).where(eq(chunks.documentId, saved.id));
    await tx.insert(chunks).values(
      newChunks.map((chunk) => {
        const embedding = embeddings.get(chunk.contentHash);
        if (!embedding) {
          throw new Error(`${document.id} has no embedding for chunk ${chunk.chunkIndex}`);
        }
        return { ...chunk, documentId: saved.id, embedding };
      }),
    );
  });

  return {
    status: stored ? "updated" : "added",
    embedded: missing.length,
    reused: newChunks.length - missing.length,
  };
}

/** The columns of a document that can change from one version to the next. */
function toRow({ title, url, license, revision, retrievedAt, content }: SourceDocument) {
  return {
    title,
    sourceUrl: url,
    license,
    contentHash: createHash("sha256").update(content).digest("hex"),
    metadata: { revision, retrievedAt: retrievedAt.toISOString() },
  };
}

/** Reads a stored document in the form that loadDocument compares, without its embeddings. */
async function findDocument(db: Db, source: string, sourceId: string) {
  const [found] = await db
    .select({
      id: documents.id,
      row: {
        title: documents.title,
        sourceUrl: documents.sourceUrl,
        license: documents.license,
        contentHash: documents.contentHash,
        metadata: documents.metadata,
      },
    })
    .from(documents)
    .where(and(eq(documents.source, source), eq(documents.sourceId, sourceId)));
  if (!found) {
    return undefined;
  }
  const storedChunks = await db
    .select({
      chunkIndex: chunks.chunkIndex,
      parentIndex: chunks.parentIndex,
      headingPath: chunks.headingPath,
      content: chunks.content,
      tokenCount: chunks.tokenCount,
      contentHash: chunks.contentHash,
      embeddingModel: chunks.embeddingModel,
    })
    .from(chunks)
    .where(eq(chunks.documentId, found.id))
    .orderBy(chunks.chunkIndex);
  return { ...found, chunks: storedChunks };
}

/** A document's stored embeddings by content hash, leaving out those of other models. */
async function findEmbeddings(
  db: Db,
  documentId: string,
  embeddingModel: string,
): Promise<Map<string, number[]>> {
  const rows = await db
    .select({ contentHash: chunks.contentHash, embedding: chunks.embedding })
    .from(chunks)
    .where(and(eq(chunks.documentId, documentId), eq(chunks.embeddingModel, embeddingModel)));
  return new Map(rows.map(({ contentHash, embedding }) => [contentHash, embedding]));
}
