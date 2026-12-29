import { type Db, sql } from "@hsa/db";

/** How many chunks each of the two searches contributes. */
const CANDIDATES = 50;

/**
 * The constant of Reciprocal Rank Fusion, from the paper that introduced it. It keeps the
 * first places close together (1/61, 1/62), so that a chunk both searches find usually beats
 * one that a single search puts first.
 */
const RRF_K = 60;

/**
 * Settings of pgvector's HNSW index for this query. They matter once the table is large enough
 * for Postgres to use the index; until then it compares every row, which is exact.
 *
 * - ef_search: how many neighbours the index keeps while it searches. More is slower but
 *   misses fewer. The default of 40 is also the most rows one scan returns, so it has to be
 *   above CANDIDATES.
 * - iterative_scan: the index finds neighbours first, and rows of other embedding models are
 *   dropped afterwards. This lets it continue until enough are left (ADR 0001).
 */
const HNSW_SETTINGS = sql`
  SELECT set_config('hnsw.ef_search', '100', true),
         set_config('hnsw.iterative_scan', 'strict_order', true)`;

export interface RankQuery {
  text: string;
  /** The embedding of `text`. */
  embedding: number[];
  /** The model that made the embedding; vectors of other models are not comparable. */
  embeddingModel: string;
}

/** A type, not an interface, because Drizzle asks for one with an index signature. */
export type RankedChunk = {
  id: string;
  documentId: string;
  parentIndex: number;
  /** Only meaningful for comparing the results of one query. */
  score: number;
};

/**
 * Finds chunks by meaning (vector search) and by their words (full-text search), and returns
 * those of both lists, best first. The lists are fused by rank, because their scores are on
 * different scales: a cosine distance and a word count cannot be added up.
 *
 * Full-text search requires every word of the query. That finds names an embedding blurs,
 * such as "Prokhorovka", and finds nothing for most full questions, where the vector results
 * then stand alone. Accepting any word instead matched up to 94% of the chunks, in an order
 * set by common words, because Postgres does not weigh rare words higher.
 */
export async function rankChunks(
  db: Db,
  { text, embedding, embeddingModel }: RankQuery,
): Promise<RankedChunk[]> {
  // A transaction, because the settings above last until the end of one.
  return db.transaction(async (tx) => {
    await tx.execute(HNSW_SETTINGS);
    return tx.execute<RankedChunk>(sql`
      WITH nearest AS (
        SELECT id, embedding <=> ${JSON.stringify(embedding)}::vector AS distance
        FROM chunks
        WHERE embedding_model = ${embeddingModel}
        ORDER BY distance
        LIMIT ${CANDIDATES}
      ),
      matching AS (
        SELECT id, ts_rank_cd(content_tsv, query) AS relevance
        FROM chunks, websearch_to_tsquery('english', ${text}) AS query
        WHERE content_tsv @@ query
        ORDER BY relevance DESC, id
        LIMIT ${CANDIDATES}
      ),
      by_meaning AS (
        SELECT id, row_number() OVER (ORDER BY distance, id) AS rank FROM nearest
      ),
      by_words AS (
        SELECT id, row_number() OVER (ORDER BY relevance DESC, id) AS rank FROM matching
      )
      SELECT
        chunks.id,
        chunks.document_id AS "documentId",
        chunks.parent_index AS "parentIndex",
        (
          coalesce(1.0 / (${RRF_K} + by_meaning.rank), 0) +
          coalesce(1.0 / (${RRF_K} + by_words.rank), 0)
        )::float8 AS score
      FROM by_meaning
      FULL JOIN by_words USING (id)
      JOIN chunks USING (id)
      ORDER BY score DESC, chunks.id`);
  });
}
