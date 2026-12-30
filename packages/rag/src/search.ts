import type { Embedder } from "@hsa/ai";
import { and, chunks, type Db, documents, eq, or } from "@hsa/db";
import { type RankedChunk, rankChunks } from "./rank.ts";
import type { Reranker } from "./rerank.ts";

/** Five results are usually 2,000 to 3,000 tokens, so a prompt has room for more than one search. */
const DEFAULT_LIMIT = 5;

/**
 * How many parents the reranker chooses from. In the eval set, 20 of the 22 scenarios have a
 * useful passage among the first 20. The time a search takes grows with this number.
 */
const RERANK_CANDIDATES = 20;

export interface SearchOptions {
  /** The most results to return. */
  limit?: number;
}

/** A passage to answer from, with what is needed to cite it. */
export interface SearchResult {
  /** The chunk that matched best; `text` is the longer passage around it. */
  chunkId: string;
  /** Where that chunk stands, e.g. "Battle of Kursk > Prelude". */
  headingPath: string;
  /** Markdown, with a heading wherever the section changes. */
  text: string;
  documentTitle: string;
  url: string;
  license: string;
  /** Only meaningful for comparing the results of one search. */
  score: number;
}

export type Search = (query: string, options?: SearchOptions) => Promise<SearchResult[]>;

/**
 * Creates the search function. It finds small chunks, which match a question precisely, and
 * returns the parents they belong to, which are long enough to answer from.
 *
 * With a reranker, it finds more parents than asked for and returns those the reranker scores
 * highest. Without one, it is much faster and less precise.
 */
export function createSearch(
  db: Db,
  embedder: Pick<Embedder, "embedQuery">,
  reranker?: Reranker,
): Search {
  return async (query, { limit = DEFAULT_LIMIT } = {}) => {
    const { embedding, model } = await embedder.embedQuery(query);
    const ranked = await rankChunks(db, { text: query, embedding, embeddingModel: model });
    const candidates = bestPerParent(ranked).slice(
      0,
      reranker ? Math.max(limit, RERANK_CANDIDATES) : limit,
    );
    const passages = await findPassages(db, candidates);

    const found = candidates.flatMap(({ id, score, ...parent }) => {
      const passage = passages.get(parentKey(parent)) ?? [];
      const match = passage.find((chunk) => chunk.id === id);
      // Gone if an ingest replaced the document after it was ranked.
      return match ? [{ match, passage, score }] : [];
    });
    const best = reranker ? await rerank(reranker, query, found) : found;

    return best.slice(0, limit).map(({ match, passage, score }) => ({
      chunkId: match.id,
      headingPath: match.headingPath,
      text: toText(passage),
      documentTitle: match.documentTitle,
      url: match.url,
      license: match.license,
      score,
    }));
  };
}

/**
 * Orders the found parents by the reranker's score, which replaces the one of the search. It reads
 * the chunk that matched, not the whole parent, most of which can be about something else.
 */
async function rerank<T extends { match: { headingPath: string; content: string } }>(
  reranker: Reranker,
  query: string,
  found: T[],
): Promise<(T & { score: number })[]> {
  const texts = found.map(({ match }) => `${match.headingPath}\n\n${match.content}`);
  const scores = await reranker(query, texts);
  return found
    .map((parent, i) => ({ ...parent, score: scores[i] ?? Number.NEGATIVE_INFINITY }))
    .sort((a, b) => b.score - a.score);
}

type Parent = Pick<RankedChunk, "documentId" | "parentIndex">;

const parentKey = ({ documentId, parentIndex }: Parent) => `${documentId}/${parentIndex}`;

/**
 * Keeps the first, and so the best, chunk of each parent. Its score stands for the parent:
 * adding up the scores would favour long parents, which have more chunks to be found.
 */
function bestPerParent(ranked: RankedChunk[]): RankedChunk[] {
  const best = new Map<string, RankedChunk>();
  for (const chunk of ranked) {
    const key = parentKey(chunk);
    if (!best.has(key)) {
      best.set(key, chunk);
    }
  }
  return [...best.values()];
}

/** Reads all chunks of the given parents, in reading order, by parent. */
async function findPassages(db: Db, parents: Parent[]) {
  // Without this, `or` would have no conditions and the query would return every chunk.
  if (parents.length === 0) {
    return new Map<string, never[]>();
  }
  const rows = await db
    .select({
      id: chunks.id,
      documentId: chunks.documentId,
      parentIndex: chunks.parentIndex,
      headingPath: chunks.headingPath,
      content: chunks.content,
      documentTitle: documents.title,
      url: documents.sourceUrl,
      license: documents.license,
    })
    .from(chunks)
    .innerJoin(documents, eq(documents.id, chunks.documentId))
    .where(
      or(
        ...parents.map(({ documentId, parentIndex }) =>
          and(eq(chunks.documentId, documentId), eq(chunks.parentIndex, parentIndex)),
        ),
      ),
    )
    .orderBy(chunks.chunkIndex);
  return Map.groupBy(rows, parentKey);
}

/**
 * Joins the chunks of a parent. A parent can span several sections, and without their
 * headings nothing would say which side "780,900 men" belongs to.
 */
function toText(passage: { headingPath: string; content: string }[]): string {
  return passage
    .map(({ headingPath, content }, i) =>
      headingPath === passage[i - 1]?.headingPath ? content : `## ${headingPath}\n\n${content}`,
    )
    .join("\n\n");
}
