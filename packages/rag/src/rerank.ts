const MODEL = "onnx-community/bge-reranker-v2-m3-ONNX";
/** A commit, so that the model cannot change under the scores measured with it. */
const REVISION = "6f5ff65298512715a1e669753bc754d2bc8f367b";

/** For the query and a passage together. Only the end of a few long chunks is cut off. */
const MAX_TOKENS = 512;
/** How many passages the model reads at once. More needs more memory. */
const BATCH_SIZE = 8;

/**
 * Scores how well each passage answers the query, in the order of `passages`. Higher is better;
 * the scores are only meaningful for comparing passages of one query.
 */
export type Reranker = (query: string, passages: string[]) => Promise<number[]>;

/**
 * Creates a reranker that runs on this machine, on the CPU. Its model is a cross-encoder: it reads
 * the query and a passage together, which is more precise than comparing two embeddings made
 * separately, but too slow for more than the best results of a search.
 *
 * The first call downloads the model (571 MB) if it is not in `modelsDir` yet, and loads it. The
 * caller names the folder, data/models in this repo, because this file cannot find it once Next.js
 * has bundled it. The library's default is inside node_modules, which a new install can empty.
 */
export function createReranker(modelsDir: string): Reranker {
  let loading: Promise<Reranker> | undefined;
  return async (query, passages) => {
    if (passages.length === 0) {
      return [];
    }
    // Kept as a promise, so that searches at the same time share one model.
    loading ??= loadModel(modelsDir).catch((error) => {
      // Try again on the next call: the download may have failed only this time.
      loading = undefined;
      throw error;
    });
    return scoreInBatches(await loading, query, passages);
  };
}

async function loadModel(modelsDir: string): Promise<Reranker> {
  // Imported here, so that a search without a reranker does not load the library.
  const { AutoModelForSequenceClassification, AutoTokenizer } = await import(
    "@huggingface/transformers"
  );
  const options = { revision: REVISION, cache_dir: modelsDir };
  const [tokenizer, model] = await Promise.all([
    AutoTokenizer.from_pretrained(MODEL, options),
    // q8: weights rounded to 8 bits, a quarter of the size of the full model.
    AutoModelForSequenceClassification.from_pretrained(MODEL, {
      ...options,
      device: "cpu",
      dtype: "q8",
    }),
  ]);
  return async (query, passages) => {
    const inputs = tokenizer(
      passages.map(() => query),
      { text_pair: passages, padding: true, truncation: true, max_length: MAX_TOKENS },
    );
    const { logits } = await model(inputs);
    return Array.from(logits.data as Float32Array);
  };
}

/**
 * Scores the passages a few at a time. Those of similar length go together, because the model
 * pads every passage of a batch to the longest one and spends as much time on the padding.
 */
export async function scoreInBatches(
  scoreBatch: Reranker,
  query: string,
  passages: string[],
): Promise<number[]> {
  const byLength = [...passages.entries()].sort(([, a], [, b]) => a.length - b.length);
  const scores = new Array<number>(passages.length);
  for (let start = 0; start < byLength.length; start += BATCH_SIZE) {
    const batch = byLength.slice(start, start + BATCH_SIZE);
    const batchScores = await scoreBatch(
      query,
      batch.map(([, passage]) => passage),
    );
    if (batchScores.length !== batch.length) {
      throw new Error(
        `Reranker returned ${batchScores.length} scores for ${batch.length} passages`,
      );
    }
    for (const [i, score] of batchScores.entries()) {
      const [place] = batch[i] as [number, string];
      scores[place] = score;
    }
  }
  return scores;
}
