import { embedMany } from "ai";
import type { AiModels, EmbeddingPurpose } from "./providers.ts";

/** Must match the vector(768) column in packages/db (ADR 0001). */
export const EMBEDDING_DIMENSIONS = 768;

/**
 * How often the AI SDK repeats a failed request, waiting 2 s, 4 s, 8 s and so on, or as long
 * as the server asks. Five retries wait about a minute, enough for Gemini's per-minute limit
 * to reset during an ingest; a user waiting for search results should see the error sooner.
 * Only rate limits, server errors and failed connections are repeated, and only for Gemini:
 * the Ollama adapter's errors do not say which kind they are, so they fail at once.
 */
const MAX_RETRIES: Record<EmbeddingPurpose, number> = { query: 2, document: 5 };

export interface EmbeddingResult {
  /** Unit length, so cosine similarity is a plain dot product (pgvector's inner product). */
  embedding: number[];
  /** For chunks.embedding_model: only vectors from the same model may be compared. */
  model: string;
}

export interface Embedder {
  /** The `model` of every result, known up front to tell which stored vectors are current. */
  embeddingModel: string;
  /** Embeds a user's search text. */
  embedQuery(text: string): Promise<EmbeddingResult>;
  /** Embeds texts to be searched, e.g. chunks. Results keep the order of `texts`. */
  embedDocuments(texts: string[]): Promise<EmbeddingResult[]>;
}

/**
 * Wraps an embedding model so every vector leaving this package is checked and comparable:
 * exactly 768 numbers, unit length, tagged with the model that made it. Queries and
 * documents are separate methods because models embed them differently (see
 * EmbeddingPurpose); one method with a flag would make the wrong choice easy to miss.
 */
export function createEmbedder(embedding: AiModels["embedding"]): Embedder {
  async function embed(purpose: EmbeddingPurpose, texts: string[]): Promise<EmbeddingResult[]> {
    if (texts.length === 0) {
      return [];
    }
    const { values, providerOptions } = embedding.request(purpose, texts);
    const { embeddings } = await embedMany({
      model: embedding.model,
      values,
      // Gemini honours this; Ollama ignores it. The length check below covers both.
      dimensions: EMBEDDING_DIMENSIONS,
      maxRetries: MAX_RETRIES[purpose],
      ...(providerOptions && { providerOptions }),
    });
    return embeddings.map((vector) => ({
      embedding: normalize(vector, embedding.name),
      model: embedding.name,
    }));
  }

  return {
    embeddingModel: embedding.name,
    async embedQuery(text) {
      const [result] = await embed("query", [text]);
      if (!result) {
        throw new Error(`Embedding model ${embedding.name} returned no embedding`);
      }
      return result;
    },
    embedDocuments: (texts) => embed("document", texts),
  };
}

/**
 * Checks a vector and scales it to unit length. Ollama already returns unit vectors, but
 * Gemini's shortened (768 of 3072) vectors are not, and scaling twice changes nothing.
 * Throws rather than store a vector the database would reject or search would misrank.
 */
function normalize(vector: number[], model: string): number[] {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Embedding model ${model} returned ${vector.length} dimensions; expected ${EMBEDDING_DIMENSIONS}`,
    );
  }
  const norm = Math.hypot(...vector);
  if (!Number.isFinite(norm) || norm === 0) {
    throw new Error(`Embedding model ${model} returned a zero or non-finite vector`);
  }
  return vector.map((value) => value / norm);
}
