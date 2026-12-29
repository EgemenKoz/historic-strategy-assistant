import { sql } from "drizzle-orm";
import {
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";

/**
 * Length of every stored embedding. nomic-embed-text returns 768 values, and
 * gemini-embedding-001 does too when asked for outputDimensionality 768. pgvector's
 * HNSW index supports at most 2000 dimensions, so Gemini's default 3072 would not fit.
 */
export const EMBEDDING_DIMENSIONS = 768;

/** Postgres full-text search vector; Drizzle has no built-in type for it. */
const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
});

/** One source text (a field manual, a campaign history, an article), before chunking. */
export const documents = pgTable(
  "documents",
  {
    // uuidv7() (Postgres 18) is time-ordered, so new rows land at the end of the index.
    id: uuid("id").primaryKey().default(sql`uuidv7()`),
    // Which source the document comes from and its id there, e.g. "wikipedia" and
    // "battle-of-kursk". Unlike the text, title or URL these never change, so a new version
    // replaces the old one instead of being stored, and found, next to it.
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    sourceUrl: text("source_url").notNull(),
    license: text("license").notNull(),
    // Hash of the full text: tells whether it changed since it was last loaded.
    contentHash: text("content_hash").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("documents_source_source_id_idx").on(table.source, table.sourceId)],
);

/** A retrievable piece of a document, with its embedding and full-text vector. */
export const chunks = pgTable(
  "chunks",
  {
    id: uuid("id").primaryKey().default(sql`uuidv7()`),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    // Chunks of a document with the same value form, in order, the longer text that the model
    // reads when one of them matches. Kept as a number, so that text is not stored twice.
    parentIndex: integer("parent_index").notNull(),
    // Where the chunk stands, e.g. "Battle of Kursk > Prelude". Text rather than an array:
    // Postgres does not allow array_to_string in a generated column such as content_tsv.
    headingPath: text("heading_path").notNull(),
    content: text("content").notNull(),
    // Hash of heading path and content: an unchanged chunk is not embedded again.
    contentHash: text("content_hash").notNull(),
    tokenCount: integer("token_count").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
    // Vectors from different models are not comparable; every query filters on this.
    embeddingModel: text("embedding_model").notNull(),
    // Computed by Postgres on every write, so it can never fall out of sync with the text.
    // Includes the heading path: a list of figures does not name its battle.
    contentTsv: tsvector("content_tsv")
      .notNull()
      .generatedAlwaysAs(sql`to_tsvector('english', heading_path || ' ' || content)`),
  },
  (table) => [
    uniqueIndex("chunks_document_id_chunk_index_idx").on(table.documentId, table.chunkIndex),
    index("chunks_embedding_hnsw_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
    index("chunks_content_tsv_gin_idx").using("gin", table.contentTsv),
  ],
);
